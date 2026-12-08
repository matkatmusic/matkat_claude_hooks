import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildHandle, buildHandleList, buildJobChatFields, buildJobValueKey, buildMessageWithRoleText, buildPaneEnvironmentFlags, getReplacementChatModel, parseSendTarget } from "./teamText.ts";
import { buildLeaderTeam, buildSampleTeam, buildTeamInMiddleOfSwap } from "./teamTestHelpers.ts";

function assertJobValueKeyUsesCapitals() {
    // Scenario: the job name goes into a settings key.  Step: build the model key for planner. Check the key.
    assert.equal(buildJobValueKey("planner", "MODEL"), "CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_PLANNER_MODEL");
}
test("test_buildJobValueKey_uses_capitals", assertJobValueKeyUsesCapitals);

function assertJobValueKeyTurnsHyphenIntoUnderscore() {
    // Scenario: a settings key has no hyphen.  Step: build the model key for Read-Find-orchestrator. Check for underscores.
    assert.equal(buildJobValueKey("Read-Find-orchestrator", "MODEL"), "CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_READ_FIND_ORCHESTRATOR_MODEL");
}
test("test_buildJobValueKey_turns_hyphen_into_underscore", assertJobValueKeyTurnsHyphenIntoUnderscore);

function assertJobValueKeyKeepsCapitalNamesInOneWord() {
    // Scenario: the role name has inner capitals.  Step: build the prompt key for PlanReviewer. Check for no underscore.
    assert.equal(buildJobValueKey("PlanReviewer", "PROMPT"), "CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_PLANREVIEWER_PROMPT");
}
test("test_buildJobValueKey_keeps_capital_names_in_one_word", assertJobValueKeyKeepsCapitalNamesInOneWord);

function assertPaneEnvironmentFlagsAreThreePairs() {
    // Scenario: each pane gets three variables.  Step: build the flags. Check the exact array.
    assert.deepEqual(buildPaneEnvironmentFlags("feature X", "planner", "feature X planner 1"), [
        "-e", "CLAUDE_TMUX_TEAM_NAME=feature X",
        "-e", "CLAUDE_TMUX_TEAM_JOB=planner",
        "-e", "CLAUDE_TMUX_TEAM_CHAT_NAME=feature X planner 1",
    ]);
}
test("test_buildPaneEnvironmentFlags_returns_three_pairs", assertPaneEnvironmentFlagsAreThreePairs);

function assertSendTargetReadsPlainJob() {
    // Scenario: the target is a job name.  Step: parse "planner". Check the job and the old-chat flag.
    assert.deepEqual(parseSendTarget("planner"), { job: "planner", isOldChat: false });
}
test("test_parseSendTarget_reads_a_plain_job", assertSendTargetReadsPlainJob);

function assertSendTargetReadsOldChat() {
    // Scenario: the target starts with old-.  Step: parse "old-planner". Check the job and the old-chat flag.
    assert.deepEqual(parseSendTarget("old-planner"), { job: "planner", isOldChat: true });
}
test("test_parseSendTarget_reads_an_old_chat_target", assertSendTargetReadsOldChat);

function assertJobChatFieldsGiveNameOfActiveChat() {
    // Scenario: the planner has one active chat.  Step: build the fields for planner. Check the key and name.
    assert.deepEqual(buildJobChatFields(buildSampleTeam(), ["planner"]), { plannerChat: "feature X planner 1" });
}
test("test_buildJobChatFields_gives_name_of_active_chat", assertJobChatFieldsGiveNameOfActiveChat);

function assertJobChatFieldsGiveNameOfNewChat() {
    // Scenario: chat 1 is leaving, chat 2 is starting.  Step: build the fields for planner. Check chat 2.
    assert.deepEqual(buildJobChatFields(buildTeamInMiddleOfSwap(), ["planner"]), { plannerChat: "feature X planner 2" });
}
test("test_buildJobChatFields_gives_name_of_new_chat_not_leaving_chat", assertJobChatFieldsGiveNameOfNewChat);

function assertJobChatFieldsGiveFirstChatNameForJobWithoutChat() {
    // Scenario: the team has no Read-Find-orchestrator chat.  Step: build the fields for it. Check chat 1 is given.
    assert.deepEqual(buildJobChatFields(buildSampleTeam(), ["Read-Find-orchestrator"]), { readFindorchestratorChat: "feature X Read-Find-orchestrator 1" });
}
test("test_buildJobChatFields_gives_first_chat_name_for_job_without_chat", assertJobChatFieldsGiveFirstChatNameForJobWithoutChat);

function assertJobChatFieldKeysHaveLowerCaseFirstLetterAndNoHyphens() {
    // Scenario: role names become placeholder keys.  Step: build the fields for PlanReviewer and Build-orchestrator. Check the keys.
    assert.deepEqual(Object.keys(buildJobChatFields(buildSampleTeam(), ["PlanReviewer", "Build-orchestrator"])), ["planReviewerChat", "buildorchestratorChat"]);
}
test("test_buildJobChatFields_makes_first_letter_lower_case_and_removes_hyphens", assertJobChatFieldKeysHaveLowerCaseFirstLetterAndNoHyphens);

function assertMessageStartsWithRoleTextWhenNeeded() {
    // Scenario: the chat has not seen its role text.  Step: build the message. Check role text, empty line, message.
    const chat = { ...buildSampleTeam().chats[0], needsRoleText: true };
    assert.equal(buildMessageWithRoleText(chat, "ROLE", "MESSAGE"), "ROLE\n\nMESSAGE");
}
test("test_buildMessageWithRoleText_puts_role_text_in_front_when_needed", assertMessageStartsWithRoleTextWhenNeeded);

function assertMessageAloneWhenNeedsRoleTextIsFalse() {
    // Scenario: the chat has seen its role text.  Step: build the message. Check that only the message comes back.
    const chat = { ...buildSampleTeam().chats[0], needsRoleText: false };
    assert.equal(buildMessageWithRoleText(chat, "ROLE", "MESSAGE"), "MESSAGE");
}
test("test_buildMessageWithRoleText_gives_message_alone_when_false", assertMessageAloneWhenNeedsRoleTextIsFalse);

function assertMessageAloneWhenNeedsRoleTextIsMissing() {
    // Scenario: the chat has no needsRoleText field.  Step: build the message. Check only the message.
    assert.equal(buildMessageWithRoleText(buildSampleTeam().chats[0], "ROLE", "MESSAGE"), "MESSAGE");
}
test("test_buildMessageWithRoleText_gives_message_alone_when_missing", assertMessageAloneWhenNeedsRoleTextIsMissing);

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
