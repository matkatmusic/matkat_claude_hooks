import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSampleTeam } from "./teamTestHelpers.ts";
import { writeTeamFile } from "./teamFile.ts";
import { waitForActiveChatOrStartOne } from "./startJobChat.ts";

function test_waitForActiveChatOrStartOne_returns_the_active_chat_of_the_job() {
    // Scenario: the job has an active chat.  Step 1: write the sample team to a temporary team file.
    const teamFilePath = join(mkdtempSync(join(tmpdir(), "start-job-chat-")), "team.json");
    writeTeamFile(teamFilePath, buildSampleTeam());
    const values = { CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_START_WAIT_SECONDS: "5" };
    // Step 2: ask for the planner chat.
    const chat = waitForActiveChatOrStartOne({ values, teamName: "feature X", allJobs: ["planner"], teamFilePath, job: "planner" });
    // Step 3: the active planner chat comes back.
    assert.equal(chat.chatName, "feature X planner 1");
}
test("test_waitForActiveChatOrStartOne_returns_the_active_chat_of_the_job", test_waitForActiveChatOrStartOne_returns_the_active_chat_of_the_job);
