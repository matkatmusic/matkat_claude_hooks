import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSingleChatEnvironmentFlags, removeSingleChatEnvironmentFromSession } from "./singleChat.ts";

// isTmuxSessionNameTaken reaches tmux_lib.run, which needs Bun, so it runs in a child process.
function executeIsTmuxSessionNameTakenInChild(sessionName: string) {
    const code = `const { isTmuxSessionNameTaken } = await import("./claude-tmux/individualSession/singleChat.ts"); console.log(JSON.stringify(isTmuxSessionNameTaken(${JSON.stringify(sessionName)})));`;
    return spawnSync("bun", ["-e", code], { encoding: "utf8", env: { ...process.env, BUN_JSC_useTailCalls: "0" }, cwd: join(import.meta.dirname, "..", "..") });
}

function test_isTmuxSessionNameTaken_false_when_only_a_longer_name_exists(t: TestContext): void {
    // Scenario: only "singleChat-test-PID-2" exists, and "singleChat-test-PID" is a prefix.  Step 1: start the longer session.
    const longerName = `singleChat-test-${process.pid}-2`;
    const newSession = spawnSync("tmux", ["new-session", "-d", "-s", longerName, "sleep", "60"], { encoding: "utf8" });
    assert.equal(newSession.status, 0, newSession.stderr);
    function killLongerNameSession(): void {
        spawnSync("tmux", ["kill-session", "-t", `=${longerName}`]);
    }
    t.after(killLongerNameSession);
    // Step 2: ask if the shorter name is taken, in a Bun child process.
    const child = executeIsTmuxSessionNameTakenInChild(`singleChat-test-${process.pid}`);
    // Step 3: check that the child worked and printed false.
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stdout.trim(), "false");
}

function test_isTmuxSessionNameTaken_true_for_the_exact_name(t: TestContext): void {
    // Scenario: the session "singleChat-test-PID-exact" exists.  Step 1: start the session. Kill it after the test.
    const exactName = `singleChat-test-${process.pid}-exact`;
    const newSession = spawnSync("tmux", ["new-session", "-d", "-s", exactName, "sleep", "60"], { encoding: "utf8" });
    assert.equal(newSession.status, 0, newSession.stderr);
    function killExactNameSession(): void {
        spawnSync("tmux", ["kill-session", "-t", `=${exactName}`]);
    }
    t.after(killExactNameSession);
    // Step 2: ask if the exact name is taken, in a Bun child process.
    const child = executeIsTmuxSessionNameTakenInChild(exactName);
    // Step 3: check that the child worked and printed true.
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stdout.trim(), "true");
}

function test_isTmuxSessionNameTaken_true_for_a_name_with_a_dot(t: TestContext): void {
    // Scenario: the session "claude-tmux-test-dot.name PID" exists. tmux reads the text after the dot as a pane.  Step 1: start it.
    const dotName = `claude-tmux-test-dot.name ${process.pid}`;
    const newSession = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{session_id}", "-s", dotName, "sleep", "60"], { encoding: "utf8" });
    assert.equal(newSession.status, 0, newSession.stderr);
    const dotSessionId = newSession.stdout.trim();
    function killDotSessionById(): void {
        // the dot in the name breaks a name target, so kill by session id
        spawnSync("tmux", ["kill-session", "-t", dotSessionId]);
    }
    t.after(killDotSessionById);
    // Step 2: ask if the dotted name is taken, in a Bun child process.
    const child = executeIsTmuxSessionNameTakenInChild(dotName);
    // Step 3: check that the child worked and printed true.
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stdout.trim(), "true");
}

function createEnvironmentTestSession(t: TestContext, caseName: string): { pane: string; sessionName: string; outputFolder: string } {
    const sessionName = `environment-test-${process.pid}-${caseName}`;
    const outputFolder = mkdtempSync(join(tmpdir(), "environment-test-"));
    const environmentFlags = buildSingleChatEnvironmentFlags("leak test", 1, "sonnet", "/tmp", "");
    const startResult = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{pane_id}", "-s", sessionName, ...environmentFlags, "cat"], { encoding: "utf8" });
    assert.equal(startResult.status, 0, startResult.stderr);
    function removeEnvironmentTestSession(): void {
        spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
        rmSync(outputFolder, { recursive: true, force: true });
    }
    t.after(removeEnvironmentTestSession);
    const pane = startResult.stdout.trim();
    return { pane, sessionName, outputFolder };
}

function readEnvironmentNameFromNewWindow(sessionName: string, outputFolder: string, extraNewWindowFlags: string[]): string {
    const outputPath = join(outputFolder, "name.txt");
    const writeCommand = `printf '%s' "\${CLAUDE_TMUX_NAME:-none}" > '${outputPath}.part' && mv '${outputPath}.part' '${outputPath}'`;
    const newWindowResult = spawnSync("tmux", ["new-window", "-d", "-t", `=${sessionName}:`, ...extraNewWindowFlags, writeCommand], { encoding: "utf8" });
    assert.equal(newWindowResult.status, 0, newWindowResult.stderr);
    for (let attempt = 0; attempt < 50; attempt++) {
        const isOutputWritten = existsSync(outputPath);
        if (isOutputWritten)
            return readFileSync(outputPath, "utf8");
        spawnSync("sleep", ["0.1"]);
    }
    throw new Error("the new window never wrote its output file");
}

function test_removeSingleChatEnvironmentFromSession_keeps_the_values_out_of_a_hand_made_window(t: TestContext): void {
    // Scenario: a window opened by hand must not get the single chat variables.  Step 1: start a detached session with them.
    const { pane, sessionName, outputFolder } = createEnvironmentTestSession(t, "leak");
    // Step 2: remove the single chat variables from the session environment.
    removeSingleChatEnvironmentFromSession(pane, buildSingleChatEnvironmentFlags("leak test", 1, "sonnet", "/tmp", ""));
    // Step 3: open a new window with no -e flag that writes the name to a file.
    const writtenName = readEnvironmentNameFromNewWindow(sessionName, outputFolder, []);
    // Step 4: check that the file holds "none".
    assert.equal(writtenName, "none");
}

function test_removeSingleChatEnvironmentFromSession_lets_a_window_with_its_own_flag_keep_its_value(t: TestContext): void {
    // Scenario: after the removal, a window with its own -e flag keeps that value.  Step 1: start a detached session.
    const { pane, sessionName, outputFolder } = createEnvironmentTestSession(t, "own");
    // Step 2: remove the single chat variables from the session environment.
    removeSingleChatEnvironmentFromSession(pane, buildSingleChatEnvironmentFlags("leak test", 1, "sonnet", "/tmp", ""));
    // Step 3: open a new window with -e CLAUDE_TMUX_NAME=own value that writes CLAUDE_TMUX_NAME to a file.
    const writtenName = readEnvironmentNameFromNewWindow(sessionName, outputFolder, ["-e", "CLAUDE_TMUX_NAME=own value"]);
    // Step 4: check that the file holds "own value".
    assert.equal(writtenName, "own value");
}

test("test_isTmuxSessionNameTaken_false_when_only_a_longer_name_exists", test_isTmuxSessionNameTaken_false_when_only_a_longer_name_exists);
test("test_isTmuxSessionNameTaken_true_for_the_exact_name", test_isTmuxSessionNameTaken_true_for_the_exact_name);
test("test_isTmuxSessionNameTaken_true_for_a_name_with_a_dot", test_isTmuxSessionNameTaken_true_for_a_name_with_a_dot);
test("test_removeSingleChatEnvironmentFromSession_keeps_the_values_out_of_a_hand_made_window", test_removeSingleChatEnvironmentFromSession_keeps_the_values_out_of_a_hand_made_window);
test("test_removeSingleChatEnvironmentFromSession_lets_a_window_with_its_own_flag_keep_its_value", test_removeSingleChatEnvironmentFromSession_lets_a_window_with_its_own_flag_keep_its_value);
