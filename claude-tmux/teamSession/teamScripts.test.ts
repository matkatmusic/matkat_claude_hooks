import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
import { buildTeamFilePath, writeTeamFile } from "./teamFile.ts";
import type { Team } from "./teamFile.ts";
import { buildHandoffPathMarkerPath, writeHandoffPathMarker } from "../shared/chatSwap.ts";

function executeScriptWithBun(scriptName: string, scriptArguments: string[]) {
    return spawnSync("bun", [`${import.meta.dirname}/${scriptName}`, ...scriptArguments], { encoding: "utf8", cwd: import.meta.dirname, env: { ...process.env, BUN_JSC_useTailCalls: "0" } });
}

function createCatSession(): { sessionId: string; pane: string } {
    const newSessionResult = spawnSync("tmux", ["new-session", "-d", "-x", "300", "-y", "50", "-P", "-F", "#{session_id} #{pane_id}", "cat"], { encoding: "utf8" });
    assert.equal(newSessionResult.status, 0);
    const [sessionId, pane] = newSessionResult.stdout.trim().split(" ");
    return { sessionId, pane };
}

function writeSwappingTeamFile(teamName: string, job: string, oldChatName: string, pane: string): string {
    const values = getValues(readSettings(DISPATCHER_DIR), "claude-tmux-team");
    const teamFilePath = buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], teamName);
    const team: Team = {
        teamName,
        workDirectory: "/w",
        chats: [
            { job, chatNumber: 1, chatName: oldChatName, pane, model: "sonnet", status: "leaving" },
            { job, chatNumber: 2, chatName: `${teamName} ${job} 2`, pane: "", model: "sonnet", status: "starting" },
        ],
    };
    writeTeamFile(teamFilePath, team);
    return teamFilePath;
}

function removeSwapTestFiles(sessionId: string, teamFilePath: string, oldSessionId: string): void {
    spawnSync("tmux", ["kill-session", "-t", sessionId]);
    rmSync(teamFilePath, { force: true });
    rmSync(`${teamFilePath}.lock`, { recursive: true, force: true });
    rmSync(`${DISPATCHER_DIR}/swap-failed/${oldSessionId}`, { force: true });
    rmSync(buildHandoffPathMarkerPath(DISPATCHER_DIR, oldSessionId), { force: true });
}

function assertPaneScreenIsEmpty(pane: string): void {
    const captureResult = spawnSync("tmux", ["capture-pane", "-p", "-t", pane], { encoding: "utf8" });
    assert.equal(captureResult.status, 0);
    assert.equal(captureResult.stdout.trim(), "");
}

function test_swapFailed_does_not_type_the_fail_notice_into_the_chat(t: TestContext): void {
    // Scenario: a failed team swap must not type the fail notice into the old chat.
    // Step 1: start a tmux session whose pane runs cat. Cat shows every typed character.
    const { sessionId, pane } = createCatSession();
    // Step 2: write a team file: an old chat in the cat pane, a new chat with no pane.
    const teamName = `swapfailed-test-${process.pid}`;
    const job = "planner";
    const oldChatName = `${teamName} ${job} 1`;
    const oldSessionId = `swap-failed-test-${process.pid}`;
    const teamFilePath = writeSwappingTeamFile(teamName, job, oldChatName, pane);
    const swapFailedMarkerPath = `${DISPATCHER_DIR}/swap-failed/${oldSessionId}`;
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
}

function test_swapFailed_removes_the_handoff_path_marker(t: TestContext): void {
    // Scenario: after a failed team swap, the handoff path marker of the old chat must be gone.
    // Step 1: start a tmux session whose pane runs cat.
    const { sessionId, pane } = createCatSession();
    // Step 2: write a team file with an old chat (leaving) and a new chat (starting).
    const teamName = `swapfailed-marker-test-${process.pid}`;
    const job = "planner";
    const oldChatName = `${teamName} ${job} 1`;
    const oldSessionId = `swap-failed-marker-test-${process.pid}`;
    const teamFilePath = writeSwappingTeamFile(teamName, job, oldChatName, pane);
    // Step 3: write the handoff path marker of the old chat.
    writeHandoffPathMarker(DISPATCHER_DIR, oldSessionId, "/w/.idleState/handoff.json");
    const handoffPathMarkerPath = buildHandoffPathMarkerPath(DISPATCHER_DIR, oldSessionId);
    assert.ok(existsSync(handoffPathMarkerPath));
    // Step 4: when the test ends, kill the session and remove the team file and the markers.
    t.after(removeSwapTestFiles.bind(null, sessionId, teamFilePath, oldSessionId));
    // Step 5: run swapFailed.ts for that team, job, old chat and old session id.
    const result = executeScriptWithBun("swapFailed.ts", [teamName, job, oldChatName, oldSessionId]);
    assert.equal(result.status, 0, result.stderr);
    // Step 6: check that the handoff path marker is gone.
    assert.equal(existsSync(handoffPathMarkerPath), false);
}

test("test_swapFailed_does_not_type_the_fail_notice_into_the_chat", test_swapFailed_does_not_type_the_fail_notice_into_the_chat);
test("test_swapFailed_removes_the_handoff_path_marker", test_swapFailed_removes_the_handoff_path_marker);
