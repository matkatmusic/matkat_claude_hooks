import { test, type TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { buildHandoffPathMarkerPath, writeHandoffPathMarker } from "../shared/chatSwap.ts";
import { buildSavedChatValuesPath, buildSwapRecordPath, writeSavedChatValues, writeSwapRecord } from "./singleChat.ts";
import { registerCleanupAfterTest, spawnScriptWithBun } from "./singleChatScriptsHelpers.ts";

function createTmuxCatSession(): { sessionId: string; pane: string } {
    const newSessionResult = spawnSync("tmux", ["new-session", "-d", "-x", "300", "-y", "50", "-P", "-F", "#{session_id} #{pane_id}", "cat"], { encoding: "utf8" });
    assert.equal(newSessionResult.status, 0);
    const [sessionId, pane] = newSessionResult.stdout.trim().split(" ");
    return { sessionId, pane };
}

function assertSwapSingleChatThrowsWithoutExactlySevenArguments(): void {
    // Scenario: swapSingleChat.ts gets five arguments, not seven.  Step 1: run swapSingleChat.ts with five arguments.
    const result = spawnScriptWithBun("swapSingleChat.ts", ["a", "1", "sonnet", "/w", "%1"], import.meta.dirname);
    // Step 2: check that it fails and the error shows the usage line.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: swapSingleChat\.ts .*<swapPercent>/);
}

function assertSwapSingleChatFailedThrowsWithoutExactlySevenArguments(): void {
    // Scenario: swapSingleChatFailed.ts gets five arguments, not seven.  Step 1: run swapSingleChatFailed.ts with five arguments.
    const result = spawnScriptWithBun("swapSingleChatFailed.ts", ["a", "1", "sonnet", "/w", "%1"], import.meta.dirname);
    // Step 2: check that it fails and the error shows the usage line.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: swapSingleChatFailed\.ts .*<swapPercent>/);
}

function assertSwapSingleChatFailedDoesNotTypeTheFailNoticeIntoTheChat(t: TestContext): void {
    // Scenario: the fail notice must not reach the old chat.  Step 1: start a tmux session running cat.
    const { sessionId, pane } = createTmuxCatSession();
    // Step 2: kill that session by its id when the test ends. Also remove the swap-failed marker.
    const oldSessionId = `swap-failed-test-${process.pid}`;
    const swapFailedMarkerPath = `${getDispatcherDirectory()}/swap-failed/${oldSessionId}`;
    registerCleanupAfterTest(t, sessionId, [swapFailedMarkerPath]);
    // Step 3: run swapSingleChatFailed.ts for that pane. No swap record exists for oldSessionId.
    const result = spawnScriptWithBun("swapSingleChatFailed.ts", ["a", "1", "sonnet", "/w", pane, oldSessionId, "80"], import.meta.dirname);
    // Step 4: check that the pane screen does not show the fail notice. Cat shows typed text.
    const captureResult = spawnSync("tmux", ["capture-pane", "-p", "-t", pane], { encoding: "utf8" });
    assert.equal(captureResult.status, 0);
    assert.doesNotMatch(captureResult.stdout, /The swap to a new chat failed/);
    // Step 5: check that the swap-failed marker file exists.
    assert.ok(existsSync(swapFailedMarkerPath));
    // Step 6: check that the script ended with no error.
    assert.equal(result.status, 0, result.stderr);
}

function assertSwapSingleChatFailedRemovesTheHandoffPathMarker(t: TestContext): void {
    // Scenario: a failed swap removes the old chat's handoff path marker.  Step 1: start a tmux session running cat.
    const { sessionId, pane } = createTmuxCatSession();
    // Step 2: write a handoff path marker for a made-up session id.
    const oldSessionId = `handoff-path-test-${process.pid}`;
    const swapFailedMarkerPath = `${getDispatcherDirectory()}/swap-failed/${oldSessionId}`;
    writeHandoffPathMarker(getDispatcherDirectory(), oldSessionId, "/w/.idleState/handoff.json");
    const handoffPathMarkerPath = buildHandoffPathMarkerPath(getDispatcherDirectory(), oldSessionId);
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

test("test_swapSingleChat_throws_without_exactly_seven_arguments", assertSwapSingleChatThrowsWithoutExactlySevenArguments);
test("test_swapSingleChatFailed_throws_without_exactly_seven_arguments", assertSwapSingleChatFailedThrowsWithoutExactlySevenArguments);
test("test_swapSingleChatFailed_does_not_type_the_fail_notice_into_the_chat", assertSwapSingleChatFailedDoesNotTypeTheFailNoticeIntoTheChat);
test("test_swapSingleChatFailed_removes_the_handoff_path_marker", assertSwapSingleChatFailedRemovesTheHandoffPathMarker);

function assertSwapSingleChatFailedAfterTheNewChatIsReadyRemovesTheSavedChatValues(): void {
    // Step 1: write the swap record of a swap that failed after the new chat became ready.
    const oldSessionId = `keep-new-chat-test-${process.pid}`;
    const stateDirectory = getValues(readSettings(getDispatcherDirectory()), "claude-tmux")["CLAUDE_HOOKS_SESSION_STATE_DIR"];
    writeSwapRecord(buildSwapRecordPath(stateDirectory, oldSessionId), { newChatName: "a 2", newPane: "%1", isNewChatReady: true });
    // Step 2: write the saved values of the old chat.
    const savedValuesPath = buildSavedChatValuesPath(getDispatcherDirectory(), oldSessionId);
    writeSavedChatValues(savedValuesPath, { CLAUDE_TMUX_NAME: "a" });
    // Step 3: run swapSingleChatFailed.ts. A resume of the old chat must not swap it again.
    const result = spawnScriptWithBun("swapSingleChatFailed.ts", ["a", "1", "sonnet", "/w", "%1", oldSessionId, "80"], import.meta.dirname);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(savedValuesPath), false);
}
test("test_swapSingleChatFailed_after_the_new_chat_is_ready_removes_the_saved_chat_values", assertSwapSingleChatFailedAfterTheNewChatIsReadyRemovesTheSavedChatValues);
