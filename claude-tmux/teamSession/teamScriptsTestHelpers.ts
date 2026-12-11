// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { buildTeamFilePath, writeTeamFile } from "./teamFile.ts";
import type { Team } from "./teamFile.ts";
import { buildHandoffPathMarkerPath } from "../shared/chatSwap.ts";

export function executeScriptWithBun(scriptName: string, scriptArguments: string[]) {
    return spawnSync("bun", [`${import.meta.dirname}/${scriptName}`, ...scriptArguments], { encoding: "utf8", cwd: import.meta.dirname, env: { ...process.env, BUN_JSC_useTailCalls: "0" } });
}

export function createCatSession(): { sessionId: string; pane: string } {
    const newSessionResult = spawnSync("tmux", ["new-session", "-d", "-x", "300", "-y", "50", "-P", "-F", "#{session_id} #{pane_id}", "cat"], { encoding: "utf8" });
    assert.equal(newSessionResult.status, 0);
    const [sessionId, pane] = newSessionResult.stdout.trim().split(" ");
    return { sessionId, pane };
}

export function writeSwappingTeamFile(teamName: string, job: string, oldChatName: string, pane: string): string {
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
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

export function removeSwapTestFiles(sessionId: string, teamFilePath: string, oldSessionId: string): void {
    spawnSync("tmux", ["kill-session", "-t", sessionId]);
    rmSync(teamFilePath, { force: true });
    rmSync(`${teamFilePath}.lock`, { recursive: true, force: true });
    rmSync(`${getDispatcherDirectory()}/swap-failed/${oldSessionId}`, { force: true });
    rmSync(buildHandoffPathMarkerPath(getDispatcherDirectory(), oldSessionId), { force: true });
}

export function assertPaneScreenIsEmpty(pane: string): void {
    const captureResult = spawnSync("tmux", ["capture-pane", "-p", "-t", pane], { encoding: "utf8" });
    assert.equal(captureResult.status, 0);
    assert.equal(captureResult.stdout.trim(), "");
}
