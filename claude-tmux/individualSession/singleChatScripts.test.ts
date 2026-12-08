import { test, type TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DISPATCHER_DIR } from "../../shared/settings.ts";
import { buildHandoffPathMarkerPath, writeHandoffPathMarker } from "../shared/chatSwap.ts";

function spawnScriptWithBun(scriptName: string, scriptArguments: string[], workDirectory: string) {
    return spawnSync("bun", [`${import.meta.dirname}/${scriptName}`, ...scriptArguments], { encoding: "utf8", cwd: workDirectory, env: { ...process.env, BUN_JSC_useTailCalls: "0" } });
}

function createTmuxCatSession(): { sessionId: string; pane: string } {
    const newSessionResult = spawnSync("tmux", ["new-session", "-d", "-x", "300", "-y", "50", "-P", "-F", "#{session_id} #{pane_id}", "cat"], { encoding: "utf8" });
    assert.equal(newSessionResult.status, 0);
    const [sessionId, pane] = newSessionResult.stdout.trim().split(" ");
    return { sessionId, pane };
}

function registerCleanupAfterTest(t: TestContext, sessionTarget: string, markerPaths: string[]): void {
    function killSessionAndRemoveMarkers(): void {
        spawnSync("tmux", ["kill-session", "-t", sessionTarget]);
        for (const markerPath of markerPaths)
            rmSync(markerPath, { force: true });
    }
    t.after(killSessionAndRemoveMarkers);
}

function test_startClaudeTmux_throws_without_a_name(): void {
    // Scenario: claude-tmux starts with no arguments.  Step 1: run startClaudeTmux.ts with no arguments.
    const result = spawnScriptWithBun("startClaudeTmux.ts", [], import.meta.dirname);
    // Step 2: check that it fails and the error says a name is needed.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /claude-tmux needs --name/);
}

function test_startClaudeTmux_throws_outside_a_git_repository(): void {
    // Scenario: claude-tmux starts outside a git repository.  Step 1: make a temporary folder with no git.
    const plainFolder = mkdtempSync(join(tmpdir(), "claude-tmux-plain-"));
    // Step 2: check that git fails in that folder, so the test proves what it claims.
    const gitResult = spawnSync("git", ["-C", plainFolder, "rev-parse"], { encoding: "utf8" });
    assert.notEqual(gitResult.status, 0);
    // Step 3: run startClaudeTmux.ts with a name in that folder.
    const result = spawnScriptWithBun("startClaudeTmux.ts", ["--name", "t"], plainFolder);
    // Step 4: check that it fails and the error says the start must be inside a git repository.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must start inside a git repository/);
}

function test_startClaudeTmux_throws_for_a_bad_swap_percent_before_it_starts_anything(): void {
    // Scenario: a bad CLAUDE_TMUX_SWAP_PERCENT must fail before the git check.  Step 1: make a temporary folder with no git.
    const plainFolder = mkdtempSync(join(tmpdir(), "claude-tmux-plain-"));
    // Step 2: run startClaudeTmux.ts with a name and CLAUDE_TMUX_SWAP_PERCENT set to "abc".
    const result = spawnSync("bun", [`${import.meta.dirname}/startClaudeTmux.ts`, "--name", "t"], { encoding: "utf8", cwd: plainFolder, env: { ...process.env, BUN_JSC_useTailCalls: "0", CLAUDE_TMUX_SWAP_PERCENT: "abc" } });
    // Step 3: check that it fails and the error names CLAUDE_TMUX_SWAP_PERCENT.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /CLAUDE_TMUX_SWAP_PERCENT/);
}

// weak test (4): same as test_startClaudeTmux_writes_no_settings_file_when_the_session_name_is_taken

function test_startClaudeTmux_writes_no_settings_file_when_the_session_name_is_taken(t: TestContext): void {
    // Scenario: a taken session name must not write the settings file.  Step 1: start tmux session claude-tmux-nowrite-PID.
    const sessionName = `claude-tmux-nowrite-${process.pid}`;
    const newSessionResult = spawnSync("tmux", ["new-session", "-d", "-s", sessionName, "sleep", "60"], { encoding: "utf8" });
    assert.equal(newSessionResult.status, 0);
    // Step 1b: kill that session when the test ends.
    registerCleanupAfterTest(t, `=${sessionName}`, []);
    // Step 2: make a new temporary folder and run git init in it.
    const gitFolder = mkdtempSync(join(tmpdir(), "claude-tmux-git-"));
    const gitInitResult = spawnSync("git", ["init"], { encoding: "utf8", cwd: gitFolder });
    assert.equal(gitInitResult.status, 0);
    // Step 3: run startClaudeTmux.ts with the same name in that folder. Check that it fails.
    const result = spawnScriptWithBun("startClaudeTmux.ts", ["--name", sessionName], gitFolder);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /already exists/);
    // Step 4: check that the project has no settings file.
    assert.equal(existsSync(join(gitFolder, ".claude", "settings.json")), false);
}

function test_swapSingleChat_throws_without_exactly_seven_arguments(): void {
    // Scenario: swapSingleChat.ts gets five arguments, not seven.  Step 1: run swapSingleChat.ts with five arguments.
    const result = spawnScriptWithBun("swapSingleChat.ts", ["a", "1", "sonnet", "/w", "%1"], import.meta.dirname);
    // Step 2: check that it fails and the error shows the usage line.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: swapSingleChat\.ts .*<swapPercent>/);
}

function test_swapSingleChatFailed_throws_without_exactly_seven_arguments(): void {
    // Scenario: swapSingleChatFailed.ts gets five arguments, not seven.  Step 1: run swapSingleChatFailed.ts with five arguments.
    const result = spawnScriptWithBun("swapSingleChatFailed.ts", ["a", "1", "sonnet", "/w", "%1"], import.meta.dirname);
    // Step 2: check that it fails and the error shows the usage line.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: swapSingleChatFailed\.ts .*<swapPercent>/);
}

function test_swapSingleChatFailed_does_not_type_the_fail_notice_into_the_chat(t: TestContext): void {
    // Scenario: the fail notice must not reach the old chat.  Step 1: start a tmux session running cat.
    const { sessionId, pane } = createTmuxCatSession();
    // Step 2: kill that session by its id when the test ends. Also remove the swap-failed marker.
    const oldSessionId = `swap-failed-test-${process.pid}`;
    const swapFailedMarkerPath = `${DISPATCHER_DIR}/swap-failed/${oldSessionId}`;
    registerCleanupAfterTest(t, sessionId, [swapFailedMarkerPath]);
    // Step 3: run swapSingleChatFailed.ts for that pane. No swap record exists for oldSessionId.
    const result = spawnScriptWithBun("swapSingleChatFailed.ts", ["a", "1", "sonnet", "/w", pane, oldSessionId, "80"], import.meta.dirname);
    // Step 4: check that the screen of the pane does not show the fail notice. Cat shows every typed character.
    const captureResult = spawnSync("tmux", ["capture-pane", "-p", "-t", pane], { encoding: "utf8" });
    assert.equal(captureResult.status, 0);
    assert.doesNotMatch(captureResult.stdout, /The swap to a new chat failed/);
    // Step 5: check that the swap-failed marker file exists.
    assert.ok(existsSync(swapFailedMarkerPath));
    // Step 6: check that the script ended with no error.
    assert.equal(result.status, 0, result.stderr);
}

function test_swapSingleChatFailed_removes_the_handoff_path_marker(t: TestContext): void {
    // Scenario: a failed swap removes the old chat's handoff path marker.  Step 1: start a tmux session running cat.
    const { sessionId, pane } = createTmuxCatSession();
    // Step 2: write a handoff path marker for a made-up session id.
    const oldSessionId = `handoff-path-test-${process.pid}`;
    const swapFailedMarkerPath = `${DISPATCHER_DIR}/swap-failed/${oldSessionId}`;
    writeHandoffPathMarker(DISPATCHER_DIR, oldSessionId, "/w/.idleState/handoff.json");
    const handoffPathMarkerPath = buildHandoffPathMarkerPath(DISPATCHER_DIR, oldSessionId);
    // Step 3: kill the tmux session by its id when the test ends. Also remove both marker files.
    registerCleanupAfterTest(t, sessionId, [swapFailedMarkerPath, handoffPathMarkerPath]);
    // Step 4: check that the marker file exists before the script runs, so the test proves what it claims.
    assert.ok(existsSync(handoffPathMarkerPath));
    // Step 5: run swapSingleChatFailed.ts for that pane. No swap record exists for oldSessionId.
    const result = spawnScriptWithBun("swapSingleChatFailed.ts", ["a", "1", "sonnet", "/w", pane, oldSessionId, "80"], import.meta.dirname);
    // Step 6: check that the script ended with no error.
    assert.equal(result.status, 0, result.stderr);
    // Step 7: check that the marker file is gone.
    assert.ok(!existsSync(handoffPathMarkerPath));
}

test("test_startClaudeTmux_throws_without_a_name", test_startClaudeTmux_throws_without_a_name);
test("test_startClaudeTmux_throws_outside_a_git_repository", test_startClaudeTmux_throws_outside_a_git_repository);
test("test_startClaudeTmux_throws_for_a_bad_swap_percent_before_it_starts_anything", test_startClaudeTmux_throws_for_a_bad_swap_percent_before_it_starts_anything);
test("test_startClaudeTmux_writes_no_settings_file_when_the_session_name_is_taken", test_startClaudeTmux_writes_no_settings_file_when_the_session_name_is_taken);
test("test_swapSingleChat_throws_without_exactly_seven_arguments", test_swapSingleChat_throws_without_exactly_seven_arguments);
test("test_swapSingleChatFailed_throws_without_exactly_seven_arguments", test_swapSingleChatFailed_throws_without_exactly_seven_arguments);
test("test_swapSingleChatFailed_does_not_type_the_fail_notice_into_the_chat", test_swapSingleChatFailed_does_not_type_the_fail_notice_into_the_chat);
test("test_swapSingleChatFailed_removes_the_handoff_path_marker", test_swapSingleChatFailed_removes_the_handoff_path_marker);
