import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { writeTeamFile, buildTeamFilePath } from "./teamFile.ts";
import { buildTranscriptDirectory } from "./teamFolders.ts";

function createGitFolder(folderPrefix: string): string {
    const workDirectory = realpathSync(mkdtempSync(join(tmpdir(), folderPrefix)));
    assert.equal(spawnSync("git", ["init"], { encoding: "utf8", cwd: workDirectory }).status, 0);
    return workDirectory;
}

function buildQuickLeaderScript(handoffFilePath: string): string {
    return `while true; do printf '❯ '; IFS= read -r line; touch '${handoffFilePath}'; done`;
}

function buildBusyLeaderScript(handoffFilePath: string, journalFilePath: string): string {
    return `while true; do printf '❯ '; IFS= read -r line; touch '${handoffFilePath}'; printf '\\033[2J\\033[H✻ Working… (1s)\\n❯ '; sleep 12; touch '${journalFilePath}'; printf '\\033[2J\\033[H'; done`;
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

function launchJobTeam(t: TestContext, workDirectory: string, teamName: string, teamLeaderSessionId: string, buildLeaderScript: (handoffFilePath: string, journalFilePath: string) => string): string {
    const jobTeamName = `${teamName} JOB`;
    const handoffFilePath = `${workDirectory}/.idleState/handoff-${teamLeaderSessionId.slice(0, 8)}.json`;
    mkdirSync(`${workDirectory}/.idleState`);
    const leaderScript = buildLeaderScript(handoffFilePath, `${workDirectory}/journal-written`);
    const { jobTeamSessionId, leaderPane } = launchLeaderSession(jobTeamName, leaderScript);
    const { jobTeamFilePath, transcriptDirectory } = writeJobTeamRecords(teamName, jobTeamName, workDirectory, leaderPane, teamLeaderSessionId);
    t.after(buildTestCleanup(jobTeamSessionId, jobTeamFilePath, transcriptDirectory, workDirectory));
    return jobTeamName;
}

function executeCloseJobTeam(teamName: string) {
    return spawnSync("bun", [`${import.meta.dirname}/closeJobTeam.ts`, "JOB"], { encoding: "utf8", env: { ...process.env, BUN_JSC_useTailCalls: "0", CLAUDE_TMUX_TEAM_NAME: teamName, CLAUDE_TMUX_TEAM_JOB: "Director" } });
}

function test_closeJobTeam_closes_a_job_team_session_whose_name_has_a_dot(t: TestContext) {
    // Scenario: the Director closes a job team with a dot in its name. Step 1: make a git folder.
    const workDirectory = createGitFolder("close-job-team-");
    const teamName = `cjt.test-${process.pid}`;
    // Step 2: start the job team session and write its team file. Cleanup runs when the test ends.
    const jobTeamName = launchJobTeam(t, workDirectory, teamName, "11111111-2222-3333-4444-555555555555", buildQuickLeaderScript);
    // Step 3: run closeJobTeam.ts as the Director of the parent team.
    const result = executeCloseJobTeam(teamName);
    // Step 4: the script succeeds and the job team session is gone.
    assert.equal(result.status, 0, result.stderr);
    const sessionListResult = spawnSync("tmux", ["list-sessions", "-F", "#{session_name}"], { encoding: "utf8" });
    assert.equal(sessionListResult.stdout.split("\n").includes(jobTeamName), false);
}
test("test_closeJobTeam_closes_a_job_team_session_whose_name_has_a_dot", test_closeJobTeam_closes_a_job_team_session_whose_name_has_a_dot);

function test_closeJobTeam_waits_for_the_busy_team_leader_before_it_kills_the_session(t: TestContext) {
    // Scenario: the team leader writes the handoff file, then stays busy. Step 1: make a git folder.
    const workDirectory = createGitFolder("close-busy-job-team-");
    const teamName = `cjt-busy-${process.pid}`;
    // Step 2: start a fake team leader that is busy for 12 seconds, then writes the journal file.
    launchJobTeam(t, workDirectory, teamName, "66666666-2222-3333-4444-555555555555", buildBusyLeaderScript);
    // Step 3: run closeJobTeam.ts as the Director of the parent team.
    const result = executeCloseJobTeam(teamName);
    // Step 4: the script succeeds and the chat wrote the journal file before the kill.
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(`${workDirectory}/journal-written`), true);
}
test("test_closeJobTeam_waits_for_the_busy_team_leader_before_it_kills_the_session", test_closeJobTeam_waits_for_the_busy_team_leader_before_it_kills_the_session);
