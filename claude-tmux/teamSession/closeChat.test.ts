import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeCloseChatWithBun } from "./closeChatTestHelpers.ts";

// No test imports closeChat.ts, because it does work on import.

test("test_closeChat_fails_when_it_gets_no_job", () => {
    // Scenario: closeChat.ts needs exactly one job argument.  Step 1: run the script with no argument.
    const result = executeCloseChatWithBun([], {});
    // Step 2: the script fails with the usage error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /usage: closeChat.ts <job>/);
});

test("test_closeChat_fails_outside_a_team_chat", () => {
    // Step 1: run the script with a job and no team environment variables.
    const result = executeCloseChatWithBun(["planner"], {});
    // Step 2: the script fails with the must run inside a team chat error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must run inside a claude-tmux team chat/);
});

test("test_closeChat_fails_when_the_job_is_not_the_job_of_the_chat", () => {
    // Step 1: run the script for job planner in a chat of job builder.
    const result = executeCloseChatWithBun(["planner"], { CLAUDE_TMUX_TEAM_NAME: "closechat-test", CLAUDE_TMUX_TEAM_JOB: "builder" });
    // Step 2: the script fails with the only the chat of the job error.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /only the chat of job planner can close its old chat/);
});
