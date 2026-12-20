// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { writeTeamFile, buildTeamFilePath } from "./teamFile.ts";
import { buildTranscriptDirectory } from "./teamFolders.ts";

export function createGitFolder(folderPrefix: string): string {
    const workDirectory = realpathSync(mkdtempSync(join(tmpdir(), folderPrefix)));
    assert.equal(spawnSync("git", ["init"], { encoding: "utf8", cwd: workDirectory }).status, 0);
    return workDirectory;
}

export function buildQuickLeaderScript(handoffFilePath: string): string {
    // return `while true; do printf '❯ '; IFS= read -r line; touch '${handoffFilePath}'; done`;
    return `while true; do printf '❯ '; IFS= read -r line; echo '{}' > '${handoffFilePath}'; done`;
}

export function buildBusyLeaderScript(handoffFilePath: string, journalFilePath: string): string {
    // return `while true; do printf '❯ '; IFS= read -r line; touch '${handoffFilePath}'; printf '\\033[2J\\033[H✻ Working… (1s)\\n❯ '; sleep 12; touch '${journalFilePath}'; printf '\\033[2J\\033[H'; done`;
    return `while true; do printf '❯ '; IFS= read -r line; echo '{}' > '${handoffFilePath}'; printf '\\033[2J\\033[H✻ Working… (1s)\\n❯ '; sleep 12; touch '${journalFilePath}'; printf '\\033[2J\\033[H'; done`;
}

function launchLeaderSession(jobTeamName: string, leaderScript: string): { jobTeamSessionId: string; leaderPane: string } {
    const newSessionResult = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{session_id} #{pane_id}", "-s", jobTeamName, "bash", "-c", leaderScript], { encoding: "utf8" });
    assert.equal(newSessionResult.status, 0);
    const [jobTeamSessionId, leaderPane] = newSessionResult.stdout.trim().split(" ");
    return { jobTeamSessionId, leaderPane };
}

function writeJobTeamRecords(teamName: string, jobTeamName: string, workDirectory: string, leaderPane: string, teamLeaderSessionId: string): { jobTeamFilePath: string; transcriptDirectory: string } {
    const teamLeaderChatName = `${jobTeamName} Planner 1`;
    const stateDirectory = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team")["CLAUDE_HOOKS_SESSION_STATE_DIR"];
    const jobTeamFilePath = buildTeamFilePath(stateDirectory, jobTeamName);
    writeTeamFile(jobTeamFilePath, { teamName: jobTeamName, workDirectory, parentTeam: teamName, chats: [{ job: "Planner", chatNumber: 1, chatName: teamLeaderChatName, pane: leaderPane, model: "sonnet", status: "active", isTeamLeader: true }] });
    const transcriptDirectory = buildTranscriptDirectory(`${homedir()}/.claude/projects`, workDirectory);
    mkdirSync(transcriptDirectory, { recursive: true });
    writeFileSync(`${transcriptDirectory}/${teamLeaderSessionId}.jsonl`, `{"customTitle":${JSON.stringify(teamLeaderChatName)}}\n`);
    return { jobTeamFilePath, transcriptDirectory };
}

function buildTestCleanup(jobTeamSessionId: string, jobTeamFilePath: string, transcriptDirectory: string, workDirectory: string): () => void {
    function removeTestSessionAndFiles() {
        spawnSync("tmux", ["kill-session", "-t", jobTeamSessionId]);
        rmSync(jobTeamFilePath, { force: true });
        rmSync(transcriptDirectory, { recursive: true, force: true });
        rmSync(workDirectory, { recursive: true, force: true });
    }
    return removeTestSessionAndFiles;
}

export function launchJobTeam(t: TestContext, workDirectory: string, teamName: string, teamLeaderSessionId: string, buildLeaderScript: (handoffFilePath: string, journalFilePath: string) => string): string {
    const jobTeamName = `${teamName} JOB`;
    const handoffFilePath = `${workDirectory}/.idleState/handoff-${teamLeaderSessionId.slice(0, 8)}.json`;
    mkdirSync(`${workDirectory}/.idleState`);
    const leaderScript = buildLeaderScript(handoffFilePath, `${workDirectory}/journal-written`);
    const { jobTeamSessionId, leaderPane } = launchLeaderSession(jobTeamName, leaderScript);
    const { jobTeamFilePath, transcriptDirectory } = writeJobTeamRecords(teamName, jobTeamName, workDirectory, leaderPane, teamLeaderSessionId);
    t.after(buildTestCleanup(jobTeamSessionId, jobTeamFilePath, transcriptDirectory, workDirectory));
    return jobTeamName;
}

export function executeCloseJobTeam(teamName: string) {
    return spawnSync("bun", [`${import.meta.dirname}/closeJobTeam.ts`, "JOB"], { encoding: "utf8", env: { ...process.env, BUN_JSC_useTailCalls: "0", CLAUDE_TMUX_TEAM_NAME: teamName, CLAUDE_TMUX_TEAM_JOB: "Director" } });
}
