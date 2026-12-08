import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildJobChatFields, buildJobValueKey, buildMessageWithRoleText, buildPaneEnvironmentFlags, parseSendTarget } from "./teamText.ts";
import { buildSampleTeam, buildTeamInMiddleOfSwap } from "./teamTestHelpers.ts";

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
