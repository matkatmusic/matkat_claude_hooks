import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildHandle, buildHandleList, getReplacementChatModel } from "./teamText.ts";
import { buildLeaderTeam, buildSampleTeam } from "./teamTestHelpers.ts";

function buildHandleValues() {
    return {
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS: "Planner,PlanAuditor",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB: "Director",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB: "TeamLeader",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LINE: '- @"{chatName}": {role}',
    };
}

function assertHandleWrapsChatNameInQuotesAfterAtSign() {
    // Scenario: chats message each other by @ handle.  Step: build the handle of "X Planner 1". Check the text.
    assert.equal(buildHandle("X Planner 1"), '@"X Planner 1"');
}
test("test_buildHandle_wraps_the_chat_name_in_quotes_after_an_at_sign", assertHandleWrapsChatNameInQuotesAfterAtSign);

function assertHandleListHasTeamLeaderFirstThenHelpers() {
    // Scenario: the Planner was replaced.  Step: build the list. Check the lines: leader, new Planner, PlanAuditor.
    assert.equal(buildHandleList(buildLeaderTeam(), buildHandleValues()), '- @"T Director 1": TeamLeader\n- @"T Planner 2": Planner\n- @"T PlanAuditor 1": PlanAuditor');
}
test("test_buildHandleList_lists_team_leader_first_then_current_helper_chats", assertHandleListHasTeamLeaderFirstThenHelpers);

function assertHandleListEndsWithDirectorChat() {
    // Scenario: Mode 2 teams list the parent Director.  Step: build the list with it. Check its line is last.
    const directorChat = { job: "Director", chatNumber: 1, chatName: "P Director 1", pane: "%9", model: "fable", status: "active" as const };
    const lines = buildHandleList(buildLeaderTeam(), buildHandleValues(), directorChat).split("\n");
    assert.equal(lines[lines.length - 1], '- @"P Director 1": Director');
}
test("test_buildHandleList_adds_the_director_chat_at_the_end", assertHandleListEndsWithDirectorChat);

function buildHandleListOfTeamWithoutTeamLeader() {
    return buildHandleList(buildSampleTeam(), buildHandleValues());
}

function assertHandleListThrowsWithoutTeamLeader() {
    // Scenario: no chat is the team leader.  Step: build the list for the sample team. Check the message.
    assert.throws(buildHandleListOfTeamWithoutTeamLeader, /the team has no team leader/);
}
test("test_buildHandleList_throws_without_team_leader", assertHandleListThrowsWithoutTeamLeader);

function buildReplacementModelValues() {
    return {
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_MODEL: "opus",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_PLANNER_MODEL: "haiku",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_MODEL: "haiku",
    };
}

function assertReplacementModelReadsSettingForTeamLeader() {
    // Scenario: the old TeamLeader chat has another model.  Step: get the replacement model. Check the setting.
    const oldChat = { job: "TeamLeader", chatNumber: 1, chatName: "T TeamLeader 1", pane: "%1", model: "fable", status: "leaving" as const, isTeamLeader: true };
    assert.equal(getReplacementChatModel(oldChat, "TeamLeader", buildReplacementModelValues()), "opus");
}
test("test_getReplacementChatModel_reads_the_setting_for_a_teamleader", assertReplacementModelReadsSettingForTeamLeader);

function assertReplacementModelKeepsOldModelForPlanner() {
    // Scenario: the old Planner chat has another model.  Step: get the replacement model. Check the old model.
    const oldChat = { job: "Planner", chatNumber: 1, chatName: "T Planner 1", pane: "%1", model: "sonnet", status: "leaving" as const };
    assert.equal(getReplacementChatModel(oldChat, "TeamLeader", buildReplacementModelValues()), "sonnet");
}
test("test_getReplacementChatModel_keeps_the_old_model_for_another_job", assertReplacementModelKeepsOldModelForPlanner);

function assertReplacementModelKeepsOldModelForLeadingDirector() {
    // Scenario: the old chat is a leading Director.  Step: get the replacement model. Check the old model.
    const oldChat = { job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%1", model: "fable", status: "leaving" as const, isTeamLeader: true };
    assert.equal(getReplacementChatModel(oldChat, "TeamLeader", buildReplacementModelValues()), "fable");
}
test("test_getReplacementChatModel_keeps_the_old_model_for_a_director_that_leads_the_team", assertReplacementModelKeepsOldModelForLeadingDirector);
