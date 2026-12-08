import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildTeamLeaderChat, findDirectorChat, getJobTeamName } from "./startJobTeamPlan.ts";
import type { Team } from "./teamFile.ts";

function getTeam(): Team {
    return { teamName: "t", workDirectory: "/w", chats: [{ job: "Director", chatNumber: 1, chatName: "t Director 1", pane: "%1", model: "sonnet", status: "active" }] };
}

function test_findDirectorChat_returns_the_active_director_chat(): void {
    // Scenario: the team has an active Director.  Step: find the chat. Check the chat name.
    assert.equal(findDirectorChat(getTeam(), { CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB: "Director" }).chatName, "t Director 1");
}

function test_findDirectorChat_throws_without_an_active_director_chat(): void {
    // Scenario: no chat has the Director job.  Step: find the chat. Check that it throws.
    assert.throws(findDirectorChat.bind(null, getTeam(),{ CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB: "Boss" }), /job Boss has no active chat/);
}

function test_getJobTeamName_returns_the_team_name_for_the_first_job(): void {
    // Scenario: the first job stays in the own team.  Step: get the name. Check for the team name.
    assert.equal(getJobTeamName(getTeam(), "jobA", true, ["t"]), "t");
}

function test_getJobTeamName_adds_the_job_name_for_a_later_job(): void {
    // Scenario: a later job gets its own team.  Step: get the name. Check for both names.
    assert.equal(getJobTeamName(getTeam(), "jobA", false, ["t"]), "t jobA");
}

function test_getJobTeamName_throws_when_the_job_team_session_is_live(): void {
    // Scenario: the session of the job team is live.  Step: get the name. Check that it throws.
    assert.throws(getJobTeamName.bind(null, getTeam(),"jobA", false, ["t jobA"]), /team t jobA already exists/);
}

function test_buildTeamLeaderChat_returns_a_starting_team_leader(): void {
    // Scenario: the settings name the TeamLeader job and model.  Step: build the chat. Check the fields.
    const chat = buildTeamLeaderChat("t", { CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB: "TeamLeader", CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_MODEL: "opus" });
    assert.equal(chat.job, "TeamLeader");
    assert.equal(chat.model, "opus");
    assert.equal(chat.status, "starting");
    assert.equal(chat.isTeamLeader, true);
}

test("test_findDirectorChat_returns_the_active_director_chat", test_findDirectorChat_returns_the_active_director_chat);
test("test_findDirectorChat_throws_without_an_active_director_chat", test_findDirectorChat_throws_without_an_active_director_chat);
test("test_getJobTeamName_returns_the_team_name_for_the_first_job", test_getJobTeamName_returns_the_team_name_for_the_first_job);
test("test_getJobTeamName_adds_the_job_name_for_a_later_job", test_getJobTeamName_adds_the_job_name_for_a_later_job);
test("test_getJobTeamName_throws_when_the_job_team_session_is_live", test_getJobTeamName_throws_when_the_job_team_session_is_live);
test("test_buildTeamLeaderChat_returns_a_starting_team_leader", test_buildTeamLeaderChat_returns_a_starting_team_leader);
