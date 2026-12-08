import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

// No test imports sendToJob.ts, because it does work on import.

function runSendToJobWithBun(scriptArguments: string[], environment: Record<string, string>) {
    const environmentWithoutTeam: Record<string, string | undefined> = { ...process.env, BUN_JSC_useTailCalls: "0" };
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_NAME;
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_JOB;
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_CHAT_NAME;
    return spawnSync("bun", [`${import.meta.dirname}/sendToJob.ts`, ...scriptArguments], { encoding: "utf8", cwd: import.meta.dirname, env: { ...environmentWithoutTeam, ...environment } });
}

function test_sendToJob_fails_when_it_gets_one_argument() {
    // Scenario: sendToJob.ts needs a job and a text.
    // Step 1: run the script with a job and no text.
    const result = runSendToJobWithBun(["Planner"], {});
    // Step 2: the script fails with the usage error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: sendToJob.ts/);
}
test("test_sendToJob_fails_when_it_gets_one_argument", test_sendToJob_fails_when_it_gets_one_argument);

function test_sendToJob_fails_outside_a_team_chat() {
    // Scenario: sendToJob.ts fails when the team environment variables are missing.
    // Step 1: run the script with a job and a text and no team environment variables.
    const result = runSendToJobWithBun(["Planner", "hello"], {});
    // Step 2: the script fails with the must run inside a team chat error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must run inside a claude-tmux team chat/);
}
test("test_sendToJob_fails_outside_a_team_chat", test_sendToJob_fails_outside_a_team_chat);

function test_sendToJob_fails_when_the_job_is_unknown() {
    // Scenario: sendToJob.ts fails for a job that is not in the job list.
    // Step 1: run the script inside a team chat with the job nosuchjob.
    const result = runSendToJobWithBun(["nosuchjob", "hello"], { CLAUDE_TMUX_TEAM_NAME: "sendjob-test", CLAUDE_TMUX_TEAM_JOB: "Director", CLAUDE_TMUX_TEAM_CHAT_NAME: "sendjob-test Director 1" });
    // Step 2: the script fails with the unknown job error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /unknown job nosuchjob/);
}
test("test_sendToJob_fails_when_the_job_is_unknown", test_sendToJob_fails_when_the_job_is_unknown);
