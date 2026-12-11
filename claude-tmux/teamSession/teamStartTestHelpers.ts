// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { writeTeamFile, buildTeamFilePath } from "./teamFile.ts";

export function executeScriptAs(scriptName: string, scriptArguments: string[], job: string) {
    return spawnSync("bun", [`${import.meta.dirname}/${scriptName}`, ...scriptArguments], { encoding: "utf8", env: { ...process.env, CLAUDE_TMUX_TEAM_NAME: "t", CLAUDE_TMUX_TEAM_JOB: job, CLAUDE_TMUX_TEAM_CHAT_NAME: `t ${job} 1` } });
}

export function executeStartClaudeTeam(workFolder: string, teamName: string, environmentOverrides: Record<string, string>) {
    return spawnSync("bun", [`${import.meta.dirname}/startClaudeTeam.ts`, "--team", "--name", teamName], { encoding: "utf8", cwd: workFolder, env: { ...process.env, BUN_JSC_useTailCalls: "0", ...environmentOverrides } });
}

export function createTeamSessionWithTeamFile(teamName: string): { sessionId: string; teamFilePath: string } {
    const newSession = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{session_id}", "-s", teamName, "sleep", "60"], { encoding: "utf8" });
    assert.equal(newSession.status, 0, newSession.stderr);
    const stateDirectory = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team")["CLAUDE_HOOKS_SESSION_STATE_DIR"];
    const teamFilePath = buildTeamFilePath(stateDirectory, teamName);
    writeTeamFile(teamFilePath, { teamName, workDirectory: "/w", chats: [] });
    return { sessionId: newSession.stdout.trim(), teamFilePath };
}

export function removeSessionAndTeamFile(sessionId: string, teamFilePath: string): void {
    spawnSync("tmux", ["kill-session", "-t", sessionId]);
    rmSync(teamFilePath, { force: true });
}
