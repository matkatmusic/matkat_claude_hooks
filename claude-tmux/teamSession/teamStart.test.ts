import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
import { startHelperChats, listHelperWindowJobs } from "./teamStart.ts";
import { writeTeamFile, buildTeamFilePath } from "./teamFile.ts";

function test_startHelperChats_throws_when_a_helper_chat_exists(): void {
    // Scenario: the team file already has a chat for one of the helper roles.
    // Step 1: write a team file with a Planner chat.
    const teamFilePath = join(mkdtempSync(join(tmpdir(), "team-start-")), "team.json");
    writeTeamFile(teamFilePath, { teamName: "t", workDirectory: "/w", chats: [{ job: "Planner", chatNumber: 1, chatName: "t Planner 1", pane: "%1", model: "sonnet", status: "active" }] });
    // Step 2: start the helper chats. Check that it throws before any pane starts.
    assert.throws(startHelperChats.bind(null, teamFilePath, "%0", { CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS: "Read-Find-orchestrator,Planner" }), /the helper chats already exist/);
}

// findWindowWithFreeSlot is no longer used: fixed window groups replace it.

function test_listHelperWindowJobs_returns_the_roles_of_each_window(): void {
    // Scenario: the settings value has two lines, one for each window.
    // Step: list the window jobs. Check that each line gives one array of role names.
    assert.deepEqual(listHelperWindowJobs({ CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HELPER_WINDOWS: "Read-Find-orchestrator,Planner,PlanReviewer\nPlanAuditor,Build-orchestrator" }), [["Read-Find-orchestrator", "Planner", "PlanReviewer"], ["PlanAuditor", "Build-orchestrator"]]);
}

function test_listHelperWindowJobs_returns_one_window_for_one_line(): void {
    // Scenario: the settings value has one line with one role.
    // Step: list the window jobs. Check that the answer is one window with that role.
    assert.deepEqual(listHelperWindowJobs({ CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HELPER_WINDOWS: "Planner" }), [["Planner"]]);
}

function executeScriptAs(scriptName: string, scriptArguments: string[], job: string) {
    return spawnSync("bun", [`${import.meta.dirname}/${scriptName}`, ...scriptArguments], { encoding: "utf8", env: { ...process.env, CLAUDE_TMUX_TEAM_NAME: "t", CLAUDE_TMUX_TEAM_JOB: job, CLAUDE_TMUX_TEAM_CHAT_NAME: `t ${job} 1` } });
}

function test_leadJobDirectly_throws_for_a_chat_that_is_not_the_director(): void {
    // Scenario: only the Director leads a job directly.
    // Step: run the script as a Planner with one argument. Check the message.
    const result = executeScriptAs("leadJobDirectly.ts", ["JOB"], "Planner");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /only the Director can run leadJobDirectly.ts/);
}

function test_leadJobDirectly_throws_without_exactly_one_argument(): void {
    // Scenario: the script needs the job text.
    // Step: run the script as the Director with no argument. Check the message.
    const result = executeScriptAs("leadJobDirectly.ts", [], "Director");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: leadJobDirectly.ts/);
}

function test_startJobTeam_throws_for_a_chat_that_is_not_the_director(): void {
    // Scenario: only the Director starts job teams.
    // Step: run the script as a Planner with two arguments. Check the message.
    const result = executeScriptAs("startJobTeam.ts", ["jobA", "JOB"], "Planner");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /only the Director can run startJobTeam.ts/);
}

function test_startJobTeam_throws_without_exactly_two_arguments(): void {
    // Scenario: the script needs the job name and the job text.
    // Step: run the script as the Director with one argument. Check the message.
    const result = executeScriptAs("startJobTeam.ts", ["jobA"], "Director");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: startJobTeam.ts/);
}

function test_startTeamHelpers_throws_for_a_chat_that_is_not_the_director(): void {
    // Scenario: only the Director starts the helper chats.
    // Step 1: run the script as a Planner chat.
    const result = spawnSync("bun", [`${import.meta.dirname}/startTeamHelpers.ts`], { encoding: "utf8", env: { ...process.env, CLAUDE_TMUX_TEAM_NAME: "t", CLAUDE_TMUX_TEAM_JOB: "Planner" } });
    // Step 2: check that it fails with the message.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /only the Director can start the helper chats/);
}

function executeStartClaudeTeam(workFolder: string, teamName: string, environmentOverrides: Record<string, string>) {
    return spawnSync("bun", [`${import.meta.dirname}/startClaudeTeam.ts`, "--team", "--name", teamName], { encoding: "utf8", cwd: workFolder, env: { ...process.env, BUN_JSC_useTailCalls: "0", ...environmentOverrides } });
}

function createTeamSessionWithTeamFile(teamName: string): { sessionId: string; teamFilePath: string } {
    const newSession = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{session_id}", "-s", teamName, "sleep", "60"], { encoding: "utf8" });
    assert.equal(newSession.status, 0, newSession.stderr);
    const stateDirectory = getValues(readSettings(DISPATCHER_DIR), "claude-tmux-team")["CLAUDE_HOOKS_SESSION_STATE_DIR"];
    const teamFilePath = buildTeamFilePath(stateDirectory, teamName);
    writeTeamFile(teamFilePath, { teamName, workDirectory: "/w", chats: [] });
    return { sessionId: newSession.stdout.trim(), teamFilePath };
}

function removeSessionAndTeamFile(sessionId: string, teamFilePath: string): void {
    spawnSync("tmux", ["kill-session", "-t", sessionId]);
    rmSync(teamFilePath, { force: true });
}

function test_startClaudeTeam_throws_outside_a_git_repository(): void {
    // Scenario: the work folder is not in a git repository. The script must stop before it starts tmux.
    // Step 1: make a plain folder. Check that git does not see a repository there.
    const plainFolder = mkdtempSync(join(tmpdir(), "claude-team-plain-"));
    assert.notEqual(spawnSync("git", ["-C", plainFolder, "rev-parse"]).status, 0);
    // Step 2: put a fake tmux first on PATH. It fails every call, so no tmux session can start.
    const fakeBinFolder = mkdtempSync(join(tmpdir(), "claude-team-fake-bin-"));
    writeFileSync(join(fakeBinFolder, "tmux"), "#!/bin/sh\nexit 1\n");
    chmodSync(join(fakeBinFolder, "tmux"), 0o755);
    // Step 3: run the script from the plain folder.
    const result = executeStartClaudeTeam(plainFolder, `claude-team-git-test-${process.pid}`, { PATH: `${fakeBinFolder}:${process.env.PATH}` });
    // Step 4: check that it fails with the message.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must start inside a git repository/);
}

function test_startClaudeTeam_stops_when_a_team_with_a_dotted_name_is_running(t: TestContext): void {
    // Scenario: a team file and a tmux session with the same dotted name exist. The script must say the team exists.
    // Step 1: start a tmux session named with a dot and write the team file for that name.
    const teamName = `ct.dot ${process.pid}-${Date.now()}`;
    const { sessionId, teamFilePath } = createTeamSessionWithTeamFile(teamName);
    // Step 2: after the test, kill the session by its id: the dot breaks a name target. Remove the team file.
    t.after(removeSessionAndTeamFile.bind(null, sessionId, teamFilePath));
    // Step 3: run the start script from inside this git repository.
    const result = executeStartClaudeTeam(import.meta.dirname, teamName, {});
    // Step 4: check that it fails with the message.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /already exists/);
}

function test_startClaudeTeam_writes_no_settings_file_when_the_team_already_exists(t: TestContext): void {
    // Scenario: a team that already exists makes the start fail. The start must not write the project settings file.
    // Step 1: start a tmux session with the team name and write the team file for that name.
    const teamName = `ct.nowrite ${process.pid}-${Date.now()}`;
    const { sessionId, teamFilePath } = createTeamSessionWithTeamFile(teamName);
    // Step 2: after the test, kill the session by its id and remove the team file.
    t.after(removeSessionAndTeamFile.bind(null, sessionId, teamFilePath));
    // Step 3: make a new git folder to be the project.
    const projectFolder = mkdtempSync(join(tmpdir(), "claude-team-project-"));
    assert.equal(spawnSync("git", ["init", projectFolder]).status, 0);
    // Step 4: run the start script from the project folder. Check that it fails.
    const result = executeStartClaudeTeam(projectFolder, teamName, {});
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /already exists/);
    // Step 5: check that the project has no settings file.
    assert.equal(existsSync(join(projectFolder, ".claude", "settings.json")), false);
}

test("test_startHelperChats_throws_when_a_helper_chat_exists", test_startHelperChats_throws_when_a_helper_chat_exists);
test("test_listHelperWindowJobs_returns_the_roles_of_each_window", test_listHelperWindowJobs_returns_the_roles_of_each_window);
test("test_listHelperWindowJobs_returns_one_window_for_one_line", test_listHelperWindowJobs_returns_one_window_for_one_line);
test("test_leadJobDirectly_throws_for_a_chat_that_is_not_the_director", test_leadJobDirectly_throws_for_a_chat_that_is_not_the_director);
test("test_leadJobDirectly_throws_without_exactly_one_argument", test_leadJobDirectly_throws_without_exactly_one_argument);
test("test_startJobTeam_throws_for_a_chat_that_is_not_the_director", test_startJobTeam_throws_for_a_chat_that_is_not_the_director);
test("test_startJobTeam_throws_without_exactly_two_arguments", test_startJobTeam_throws_without_exactly_two_arguments);
test("test_startTeamHelpers_throws_for_a_chat_that_is_not_the_director", test_startTeamHelpers_throws_for_a_chat_that_is_not_the_director);
test("test_startClaudeTeam_throws_outside_a_git_repository", test_startClaudeTeam_throws_outside_a_git_repository);
test("test_startClaudeTeam_stops_when_a_team_with_a_dotted_name_is_running", test_startClaudeTeam_stops_when_a_team_with_a_dotted_name_is_running);
test("test_startClaudeTeam_writes_no_settings_file_when_the_team_already_exists", test_startClaudeTeam_writes_no_settings_file_when_the_team_already_exists);
