import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

// No test imports leadJobDirectly.ts, because it does work on import.

function runLeadJobDirectlyWithBun(scriptArguments: string[], environment: Record<string, string>) {
    const environmentWithoutTeam: Record<string, string | undefined> = { ...process.env, BUN_JSC_useTailCalls: "0" };
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_NAME;
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_JOB;
    return spawnSync("bun", [`${import.meta.dirname}/leadJobDirectly.ts`, ...scriptArguments], { encoding: "utf8", cwd: import.meta.dirname, env: { ...environmentWithoutTeam, ...environment } });
}

function test_leadJobDirectly_fails_outside_a_team_chat() {
    // Scenario: leadJobDirectly.ts fails when the team environment variables are missing.
    // Step 1: run the script with a job text and no team environment variables.
    const result = runLeadJobDirectlyWithBun(["write the plan"], {});
    // Step 2: the script fails with the must run inside a team chat error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must run inside a claude-tmux team chat/);
}
test("test_leadJobDirectly_fails_outside_a_team_chat", test_leadJobDirectly_fails_outside_a_team_chat);

function test_leadJobDirectly_fails_when_the_chat_is_not_the_director() {
    // Scenario: only the Director can run leadJobDirectly.ts.
    // Step 1: run the script in a chat of job builder.
    const result = runLeadJobDirectlyWithBun(["write the plan"], { CLAUDE_TMUX_TEAM_NAME: "leadjob-test", CLAUDE_TMUX_TEAM_JOB: "builder" });
    // Step 2: the script fails with the only the Director error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /only the Director can run leadJobDirectly.ts/);
}
test("test_leadJobDirectly_fails_when_the_chat_is_not_the_director", test_leadJobDirectly_fails_when_the_chat_is_not_the_director);

function test_leadJobDirectly_fails_when_it_gets_no_job_text() {
    // Scenario: leadJobDirectly.ts needs exactly one job text argument.
    // Step 1: run the script as the Director with no argument.
    const result = runLeadJobDirectlyWithBun([], { CLAUDE_TMUX_TEAM_NAME: "leadjob-test", CLAUDE_TMUX_TEAM_JOB: "Director" });
    // Step 2: the script fails with the usage error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: leadJobDirectly.ts/);
}
test("test_leadJobDirectly_fails_when_it_gets_no_job_text", test_leadJobDirectly_fails_when_it_gets_no_job_text);
