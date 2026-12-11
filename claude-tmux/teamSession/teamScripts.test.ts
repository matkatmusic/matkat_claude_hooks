import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { getDispatcherDirectory } from "../../shared/settings.ts";
import { buildHandoffPathMarkerPath, writeHandoffPathMarker } from "../shared/chatSwap.ts";
import { assertPaneScreenIsEmpty, createCatSession, executeScriptWithBun, removeSwapTestFiles, writeSwappingTeamFile } from "./teamScriptsTestHelpers.ts";

test("test_swapFailed_does_not_type_the_fail_notice_into_the_chat", (t) => {
    // Scenario: a failed swap types no fail notice into the old chat.  Step 1: start a pane running cat.
    const { sessionId, pane } = createCatSession();
    // Step 2: write a team file: an old chat in the cat pane, a new chat with no pane.
    const teamName = `swapfailed-test-${process.pid}`;
    const job = "planner";
    const oldChatName = `${teamName} ${job} 1`;
    const oldSessionId = `swap-failed-test-${process.pid}`;
    const teamFilePath = writeSwappingTeamFile(teamName, job, oldChatName, pane);
    const swapFailedMarkerPath = `${getDispatcherDirectory()}/swap-failed/${oldSessionId}`;
    // Step 3: when the test ends, kill the session and remove the team file and the markers.
    t.after(removeSwapTestFiles.bind(null, sessionId, teamFilePath, oldSessionId));
    // Step 4: run swapFailed.ts for that team, job, old chat and old session id.
    const result = executeScriptWithBun("swapFailed.ts", [teamName, job, oldChatName, oldSessionId]);
    // Step 5: check the pane screen is empty. Check this first: old code also errors in a cat pane.
    assertPaneScreenIsEmpty(pane);
    // Step 6: check that the script ended with no error.
    assert.equal(result.status, 0, result.stderr);
    // Step 7: check that the swap-failed marker file exists.
    assert.ok(existsSync(swapFailedMarkerPath));
});

test("test_swapFailed_removes_the_handoff_path_marker", (t) => {
    // Scenario: a failed swap removes the old chat's handoff path marker.  Step 1: start a pane running cat.
    const { sessionId, pane } = createCatSession();
    // Step 2: write a team file with an old chat (leaving) and a new chat (starting).
    const teamName = `swapfailed-marker-test-${process.pid}`;
    const job = "planner";
    const oldChatName = `${teamName} ${job} 1`;
    const oldSessionId = `swap-failed-marker-test-${process.pid}`;
    const teamFilePath = writeSwappingTeamFile(teamName, job, oldChatName, pane);
    // Step 3: write the handoff path marker of the old chat.
    writeHandoffPathMarker(getDispatcherDirectory(), oldSessionId, "/w/.idleState/handoff.json");
    const handoffPathMarkerPath = buildHandoffPathMarkerPath(getDispatcherDirectory(), oldSessionId);
    assert.ok(existsSync(handoffPathMarkerPath));
    // Step 4: when the test ends, kill the session and remove the team file and the markers.
    t.after(removeSwapTestFiles.bind(null, sessionId, teamFilePath, oldSessionId));
    // Step 5: run swapFailed.ts for that team, job, old chat and old session id.
    const result = executeScriptWithBun("swapFailed.ts", [teamName, job, oldChatName, oldSessionId]);
    assert.equal(result.status, 0, result.stderr);
    // Step 6: check that the handoff path marker is gone.
    assert.equal(existsSync(handoffPathMarkerPath), false);
});
