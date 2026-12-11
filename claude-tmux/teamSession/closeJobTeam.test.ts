import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { buildBusyLeaderScript, buildQuickLeaderScript, createGitFolder, executeCloseJobTeam, launchJobTeam } from "./closeJobTeamTestHelpers.ts";

test("test_closeJobTeam_closes_a_job_team_session_whose_name_has_a_dot", (t) => {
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
});

test("test_closeJobTeam_waits_for_the_busy_team_leader_before_it_kills_the_session", (t) => {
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
});
