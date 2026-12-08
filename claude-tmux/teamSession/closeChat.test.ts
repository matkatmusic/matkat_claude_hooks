import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

// No test imports closeChat.ts, because it does work on import.

function runCloseChatWithBun(scriptArguments: string[], environment: Record<string, string>) {
    const environmentWithoutTeam: Record<string, string | undefined> = { ...process.env, BUN_JSC_useTailCalls: "0" };
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_NAME;
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_JOB;
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_CLOSE_IN_BACKGROUND;
    return spawnSync("bun", [`${import.meta.dirname}/closeChat.ts`, ...scriptArguments], { encoding: "utf8", cwd: import.meta.dirname, env: { ...environmentWithoutTeam, ...environment } });
}

function test_closeChat_fails_when_it_gets_no_job() {
    // Scenario: closeChat.ts needs exactly one job argument.
    // Step 1: run the script with no argument.
    const result = runCloseChatWithBun([], {});
    // Step 2: the script fails with the usage error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: closeChat.ts <job>/);
}
test("test_closeChat_fails_when_it_gets_no_job", test_closeChat_fails_when_it_gets_no_job);

function test_closeChat_fails_outside_a_team_chat() {
    // Scenario: closeChat.ts fails when the team environment variables are missing.
    // Step 1: run the script with a job and no team environment variables.
    const result = runCloseChatWithBun(["planner"], {});
    // Step 2: the script fails with the must run inside a team chat error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must run inside a claude-tmux team chat/);
}
test("test_closeChat_fails_outside_a_team_chat", test_closeChat_fails_outside_a_team_chat);

function test_closeChat_fails_when_the_job_is_not_the_job_of_the_chat() {
    // Scenario: only the chat of a job can close its old chat.
    // Step 1: run the script for job planner in a chat of job builder.
    const result = runCloseChatWithBun(["planner"], { CLAUDE_TMUX_TEAM_NAME: "closechat-test", CLAUDE_TMUX_TEAM_JOB: "builder" });
    // Step 2: the script fails with the only the chat of the job error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /only the chat of job planner can close its old chat/);
}
test("test_closeChat_fails_when_the_job_is_not_the_job_of_the_chat", test_closeChat_fails_when_the_job_is_not_the_job_of_the_chat);
