import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeLeadJobDirectlyWithBun } from "./leadJobDirectlyTestHelpers.ts";

// No test imports leadJobDirectly.ts, because it does work on import.

test("test_assert_leadJobDirectly_fails_outside_a_team_chat", () => {
    // leadJobDirectly.ts fails with a job text and no team environment variables.
    const result = executeLeadJobDirectlyWithBun(["write the plan"], {});
    // Step 2: the script fails with the must run inside a team chat error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must run inside a claude-tmux team chat/);
});

test("test_assert_leadJobDirectly_fails_when_the_chat_is_not_the_director", () => {
    // Scenario: only the Director can run leadJobDirectly.ts.  Step 1: run the script in a chat of job builder.
    const result = executeLeadJobDirectlyWithBun(["write the plan"], { CLAUDE_TMUX_TEAM_NAME: "leadjob-test", CLAUDE_TMUX_TEAM_JOB: "builder" });
    // Step 2: the script fails with the only the Director error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /only the Director can run leadJobDirectly.ts/);
});

test("test_assert_leadJobDirectly_fails_when_it_gets_no_job_text", () => {
    // Scenario: leadJobDirectly.ts needs exactly one job text argument.  Step 1: run the script as the Director with no argument.
    const result = executeLeadJobDirectlyWithBun([], { CLAUDE_TMUX_TEAM_NAME: "leadjob-test", CLAUDE_TMUX_TEAM_JOB: "Director" });
    // Step 2: the script fails with the usage error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: leadJobDirectly.ts/);
});
