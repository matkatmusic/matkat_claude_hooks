import { afterEach, beforeEach, test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { wrapShellWord } from "../shared/chatSwap.ts";
import { applySavedRunValues, buildSingleChatEnvironmentFlags, buildSingleChatPaneCommand, RUN_VALUE_NAMES, writeSavedChatValues } from "./singleChat.ts";

function deleteRunValues(): void {
    for (const runValueName of RUN_VALUE_NAMES)
        delete process.env[runValueName];
}

beforeEach(deleteRunValues);
afterEach(deleteRunValues);

const FLAGS = '--strict-mcp-config --tools Bash,Read --settings \'/a b/s.json\'';
const TODAY_ENVIRONMENT_FLAGS = ["-e", "CLAUDE_TMUX_NAME=bed", "-e", "CLAUDE_TMUX_CHAT_NUMBER=2", "-e", "CLAUDE_TMUX_MODEL=haiku", "-e", "CLAUDE_TMUX_WORK_DIRECTORY=/w"];

function buildPlainClaudeCommand(flagText: string): string {
    return `zsh -ic ${wrapShellWord(`claude --name ${wrapShellWord("bed 1")} --model ${wrapShellWord("haiku")}${flagText} -- ${wrapShellWord("hi")}`)}`;
}

test("test_pane_command_is_todays_command_without_run_values", () => {
    assert.equal(buildSingleChatPaneCommand("bed 1", "haiku", "hi"), buildPlainClaudeCommand(""));
});

test("test_pane_command_holds_the_chat_flags", () => {
    process.env.CLAUDE_TMUX_CHAT_FLAGS = FLAGS;
    assert.equal(buildSingleChatPaneCommand("bed 1", "haiku", "hi"), buildPlainClaudeCommand(` ${FLAGS}`));
});

test("test_environment_flags_are_todays_flags_without_run_values", () => {
    assert.deepEqual(buildSingleChatEnvironmentFlags("bed", 2, "haiku", "/w", ""), TODAY_ENVIRONMENT_FLAGS);
});

test("test_environment_flags_carry_the_run_values", () => {
    process.env.CLAUDE_TMUX_CHAT_FLAGS = FLAGS;
    process.env.CLAUDE_TMUX_REPORTS = "off";
    assert.deepEqual(buildSingleChatEnvironmentFlags("bed", 2, "haiku", "/w", ""), [...TODAY_ENVIRONMENT_FLAGS, "-e", `CLAUDE_TMUX_CHAT_FLAGS=${FLAGS}`, "-e", "CLAUDE_TMUX_REPORTS=off"]);
});

function createSavedValuesPath(): string {
    return join(mkdtempSync(join(tmpdir(), "run-values-")), "saved.json");
}

test("test_applySavedRunValues_changes_nothing_without_a_saved_file", () => {
    const environment: NodeJS.ProcessEnv = { A: "1" };
    applySavedRunValues(createSavedValuesPath(), environment);
    assert.deepEqual(environment, { A: "1" });
});

test("test_applySavedRunValues_changes_nothing_for_a_file_without_run_values", () => {
    const savedValuesPath = createSavedValuesPath();
    writeSavedChatValues(savedValuesPath, { CLAUDE_TMUX_NAME: "bed", CLAUDE_TMUX_MODEL: "haiku" });
    const environment: NodeJS.ProcessEnv = { A: "1" };
    applySavedRunValues(savedValuesPath, environment);
    assert.deepEqual(environment, { A: "1" });
});

test("test_applySavedRunValues_takes_only_the_run_values_of_the_file", () => {
    const savedValuesPath = createSavedValuesPath();
    writeFileSync(savedValuesPath, JSON.stringify({ CLAUDE_TMUX_NAME: "other", CLAUDE_TMUX_REPORTS: "off" }));
    const environment: NodeJS.ProcessEnv = { CLAUDE_TMUX_NAME: "bed" };
    applySavedRunValues(savedValuesPath, environment);
    assert.deepEqual(environment, { CLAUDE_TMUX_NAME: "bed", CLAUDE_TMUX_REPORTS: "off" });
});

test("test_applySavedRunValues_throws_for_a_broken_file", () => {
    const savedValuesPath = createSavedValuesPath();
    writeFileSync(savedValuesPath, "{");
    assert.throws(() => applySavedRunValues(savedValuesPath, {}), SyntaxError);
});

test("test_a_start_that_creates_the_tmux_server_leaves_no_run_value_for_other_sessions", () => {
    // A private tmux server, so the user's server is not touched.
    const socketFolder = mkdtempSync(join(tmpdir(), "rv-"));
    const environment: NodeJS.ProcessEnv = { ...process.env, TMUX_TMPDIR: socketFolder, CLAUDE_TMUX_REPORTS: "off" };
    delete environment.TMUX;
    const script = `
        import { execFileSync } from "node:child_process";
        import { buildSingleChatEnvironmentFlags, removeSingleChatEnvironmentFromSession } from "${import.meta.dirname}/singleChat.ts";
        const flags = buildSingleChatEnvironmentFlags("bed", 1, "haiku", "/tmp", "");
        const pane = execFileSync("tmux", ["new-session", "-d", "-P", "-F", "#{pane_id}", "-s", "bed", ...flags, "cat"], { encoding: "utf8" }).trim();
        removeSingleChatEnvironmentFromSession(pane, flags);
        console.log(execFileSync("tmux", ["show-environment", "-g"], { encoding: "utf8" }));
        execFileSync("tmux", ["kill-server"]);
    `;
    const child = spawnSync("bun", ["-e", script], { encoding: "utf8", env: environment });
    assert.equal(child.status, 0, child.stderr);
    assert.match(child.stdout, /^PATH=/m);
    assert.doesNotMatch(child.stdout, /^CLAUDE_TMUX_REPORTS=/m);
});

test("test_run_values_stay_through_two_swaps", () => {
    // Step 1: a chat with run values saves them at start.
    const firstSavedPath = createSavedValuesPath();
    writeSavedChatValues(firstSavedPath, { CLAUDE_TMUX_CHAT_FLAGS: FLAGS });
    // Step 2: each swap reads them, and the new chat saves its own file again.
    const firstSwapEnvironment: NodeJS.ProcessEnv = {};
    applySavedRunValues(firstSavedPath, firstSwapEnvironment);
    const secondSavedPath = createSavedValuesPath();
    writeSavedChatValues(secondSavedPath, firstSwapEnvironment);
    const secondSwapEnvironment: NodeJS.ProcessEnv = {};
    applySavedRunValues(secondSavedPath, secondSwapEnvironment);
    assert.equal(secondSwapEnvironment.CLAUDE_TMUX_CHAT_FLAGS, FLAGS);
});
