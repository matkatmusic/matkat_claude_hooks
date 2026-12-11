import { test } from "node:test";
import { strict as assert } from "node:assert";
import { collectUnknownPlaceholders, getFieldsOfAllTexts, getTeamValues } from "./dispatchValuesTextsTestHelpers.ts";

test("test_texts_use_only_fields_that_the_scripts_give", () => {
    // Scenario: fillTemplate throws on an unknown field.  Step 1: list the fields that the scripts give.
    const fieldsOfText = getFieldsOfAllTexts();
    // Step 2: collect the placeholders that are not in the fields of their text. The list must be empty.
    assert.deepEqual(collectUnknownPlaceholders(fieldsOfText), []);
});

// function assert_directorStartPrompt_names_both_scripts_and_the_team_limit() {
//     // The Director needs the exact commands of Mode 1 and Mode 2: check commands and placeholders.
//     const directorStartPrompt = joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_START_PROMPT");
//     assert.ok(directorStartPrompt.includes('bun {leadScript} "JOB-TEXT"'));
//     assert.ok(directorStartPrompt.includes('bun {jobTeamScript} "JOB-NAME" "JOB-TEXT"'));
//     assert.ok(directorStartPrompt.includes("{maxTeams}"));
//     assert.ok(directorStartPrompt.includes("{readFindHandle}"));
// }
// test("test_directorStartPrompt_names_both_scripts_and_the_team_limit", assert_directorStartPrompt_names_both_scripts_and_the_team_limit);

// function assert_director_start_prompt_holds_the_close_team_command() {
//     // Scenario: the Director closes a job team with an exact command.  Step: read the text. Check the close command.
//     const directorStartPrompt = joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_START_PROMPT");
//     assert.ok(directorStartPrompt.includes('bun {closeTeamScript} "JOB-NAME"'));
// }
// test("test_director_start_prompt_holds_the_close_team_command", assert_director_start_prompt_holds_the_close_team_command);

test("test_teamValues_name_the_read_find_job", () => {
    // The Director needs the Read-Find job name: check the name is in the job value and list.
    const teamValues = getTeamValues();
    assert.equal(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_READ_FIND_JOB"], "Read-Find-orchestrator");
    const jobsText = String(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"]);
    const jobNames = jobsText.split(",");
    assert.ok(jobNames.includes("Read-Find-orchestrator"));
});

// function assert_teamLeaderPrompt_has_seven_steps_and_the_send_message_rule() {
//     // The TeamLeader runs seven steps and sends with SendMessage: check step 7 and placeholders.
//     const teamLeaderPrompt = joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_PROMPT");
//     assert.ok(teamLeaderPrompt.includes("\n7. "));
//     assert.ok(teamLeaderPrompt.includes("{maxRounds}"));
//     assert.ok(teamLeaderPrompt.includes("SendMessage"));
//     assert.ok(teamLeaderPrompt.includes("{userQuestionRule}"));
// }
// test("test_teamLeaderPrompt_has_seven_steps_and_the_send_message_rule", assert_teamLeaderPrompt_has_seven_steps_and_the_send_message_rule);

// weak test (1): checks only prompt wording

// function assert_replacedNotice_and_handleLine_have_the_given_shape() {
//     // Scenario: the user fixes the notice text and the handle line.  Step: read both values. Check the exact text.
//     assert.equal(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_REPLACED_NOTICE"), "[claude-tmux-team] {newHandle} replaces {oldHandle}. Use the ListAgents tool to check chat names. No task to track this swap is necessary. No reply is necessary.");
//     assert.equal(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LINE"), '- @"{chatName}": {role}');
// }
// test("test_replacedNotice_and_handleLine_have_the_given_shape", assert_replacedNotice_and_handleLine_have_the_given_shape);

// function assert_leavingNotice_tells_the_old_chat_to_pass_on_messages() {
//     // Scenario: a message can reach the old chat during the handoff.  Step: read the notice. Check the pass-on sentence.
//     assert.ok(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_LEAVING_NOTICE").includes("Pass on to {newHandle} any message that still reaches you."));
// }
// test("test_leavingNotice_tells_the_old_chat_to_pass_on_messages", assert_leavingNotice_tells_the_old_chat_to_pass_on_messages);

// function assert_leavingNotice_has_the_prefix_and_the_list_agents_and_no_task_sentences() {
//     // The old chat checks chat names and makes no task: check the prefix and both sentences.
//     const leavingNotice = joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_LEAVING_NOTICE");
//     assert.ok(leavingNotice.startsWith("[claude-tmux-team] "));
//     assert.ok(leavingNotice.includes("Use the ListAgents tool to check chat names. Do not create a task for this replacement."));
// }
// test("test_leavingNotice_has_the_prefix_and_the_list_agents_and_no_task_sentences", assert_leavingNotice_has_the_prefix_and_the_list_agents_and_no_task_sentences);

// weak test (1): checks only prompt wording

// weak test (1): checks only prompt wording
