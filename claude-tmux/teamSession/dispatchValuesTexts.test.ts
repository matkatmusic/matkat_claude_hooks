import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

function getTeamValues(): Record<string, string | string[]> {
    const dispatchSettings = JSON.parse(readFileSync(`${import.meta.dirname}/../../dispatcher/dispatch.json`, "utf8"));
    return dispatchSettings.values["claude-tmux-team"];
}

function joinValue(valueKey: string): string {
    const teamValues = getTeamValues();
    return [teamValues[valueKey]].flat().join("\n");
}

function getFieldsOfLeaderTexts(): Record<string, string[]> {
    return {
        DIRECTOR_START_PROMPT: ["leadScript", "jobTeamScript", "closeTeamScript", "maxTeams", "readFindHandle"],
        TEAMLEADER_PROMPT: ["maxRounds", "userQuestionRule"],
        TEAMLEADER_QUESTION_RULE_MODE_1: [],
        TEAMLEADER_QUESTION_RULE_MODE_2: ["directorHandle"],
    };
}

function getFieldsOfJobTexts(): Record<string, string[]> {
    return {
        READ_FIND_ORCHESTRATOR_PROMPT: [],
        PLANNER_PROMPT: [],
        PLANREVIEWER_PROMPT: [],
        PLANAUDITOR_PROMPT: [],
        BUILD_ORCHESTRATOR_PROMPT: [],
        JOB_HEADER: [],
        HANDLE_LIST_HEADER: [],
    };
}

function getFieldsOfSwapTexts(): Record<string, string[]> {
    return {
        HANDLE_LINE: ["chatName", "role"],
        WORKTREE_TEXT: ["worktreePath", "branch", "baseBranch"],
        TAKEOVER_PROMPT: ["oldHandle", "handoffPath", "closeScript", "job", "logPath"],
        LEAVING_NOTICE: ["newHandle"],
        REPLACED_NOTICE: ["oldHandle", "newHandle"],
    };
}

function collectUnknownPlaceholders(fieldsOfText: Record<string, string[]>): string[] {
    const teamValues = getTeamValues();
    const unknownPlaceholders: string[] = [];
    for (const [valueKey, fields] of Object.entries(fieldsOfText)) {
        assert.notEqual(teamValues[`CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_${valueKey}`], undefined, valueKey);
        for (const placeholder of joinValue(`CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_${valueKey}`).matchAll(/\{(\w+)\}/g)) {
            const isKnownField = fields.includes(placeholder[1]);
            if (!isKnownField)
                unknownPlaceholders.push(`${valueKey} ${placeholder[1]}`);
        }
    }
    return unknownPlaceholders;
}

function assert_texts_use_only_fields_that_the_scripts_give() {
    // Scenario: fillTemplate throws on an unknown field.  Step 1: list the fields that the scripts give.
    const fieldsOfText = { ...getFieldsOfLeaderTexts(), ...getFieldsOfJobTexts(), ...getFieldsOfSwapTexts() };
    // Step 2: collect the placeholders that are not in the fields of their text. The list must be empty.
    assert.deepEqual(collectUnknownPlaceholders(fieldsOfText), []);
}
test("test_texts_use_only_fields_that_the_scripts_give", assert_texts_use_only_fields_that_the_scripts_give);

function assert_directorStartPrompt_names_both_scripts_and_the_team_limit() {
    // Scenario: the Director needs the exact commands of Mode 1 and Mode 2.  Step: read the text. Check both commands and the placeholders.
    const directorStartPrompt = joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_START_PROMPT");
    assert.ok(directorStartPrompt.includes('bun {leadScript} "JOB-TEXT"'));
    assert.ok(directorStartPrompt.includes('bun {jobTeamScript} "JOB-NAME" "JOB-TEXT"'));
    assert.ok(directorStartPrompt.includes("{maxTeams}"));
    assert.ok(directorStartPrompt.includes("{readFindHandle}"));
}
test("test_directorStartPrompt_names_both_scripts_and_the_team_limit", assert_directorStartPrompt_names_both_scripts_and_the_team_limit);

function assert_director_start_prompt_holds_the_close_team_command() {
    // Scenario: the Director closes a job team with an exact command.  Step: read the text. Check the close command.
    const directorStartPrompt = joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_START_PROMPT");
    assert.ok(directorStartPrompt.includes('bun {closeTeamScript} "JOB-NAME"'));
}
test("test_director_start_prompt_holds_the_close_team_command", assert_director_start_prompt_holds_the_close_team_command);

function assert_teamValues_name_the_read_find_job() {
    // Scenario: the Director needs the Read-Find job name.  Step: read the job value and the job list. Check the name is in both.
    const teamValues = getTeamValues();
    assert.equal(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_READ_FIND_JOB"], "Read-Find-orchestrator");
    const jobsText = String(teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"]);
    const jobNames = jobsText.split(",");
    assert.ok(jobNames.includes("Read-Find-orchestrator"));
}
test("test_teamValues_name_the_read_find_job", assert_teamValues_name_the_read_find_job);

function assert_teamLeaderPrompt_has_seven_steps_and_the_send_message_rule() {
    // Scenario: the TeamLeader runs seven steps and sends messages with SendMessage.  Step: read the text. Check step 7 and the placeholders.
    const teamLeaderPrompt = joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_PROMPT");
    assert.ok(teamLeaderPrompt.includes("\n7. "));
    assert.ok(teamLeaderPrompt.includes("{maxRounds}"));
    assert.ok(teamLeaderPrompt.includes("SendMessage"));
    assert.ok(teamLeaderPrompt.includes("{userQuestionRule}"));
}
test("test_teamLeaderPrompt_has_seven_steps_and_the_send_message_rule", assert_teamLeaderPrompt_has_seven_steps_and_the_send_message_rule);

// weak test (1): checks only prompt wording

function assert_replacedNotice_and_handleLine_have_the_given_shape() {
    // Scenario: the user fixes the notice text and the handle line.  Step: read both values. Check the exact text.
    assert.equal(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_REPLACED_NOTICE"), "[claude-tmux-team] {newHandle} replaces {oldHandle}. Use the ListAgents tool to check chat names. No task to track this swap is necessary. No reply is necessary.");
    assert.equal(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LINE"), '- @"{chatName}": {role}');
}
test("test_replacedNotice_and_handleLine_have_the_given_shape", assert_replacedNotice_and_handleLine_have_the_given_shape);

function assert_leavingNotice_tells_the_old_chat_to_pass_on_messages() {
    // Scenario: a message can reach the old chat during the handoff.  Step: read the notice. Check the pass-on sentence.
    assert.ok(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_LEAVING_NOTICE").includes("Pass on to {newHandle} any message that still reaches you."));
}
test("test_leavingNotice_tells_the_old_chat_to_pass_on_messages", assert_leavingNotice_tells_the_old_chat_to_pass_on_messages);

function assert_leavingNotice_has_the_prefix_and_the_list_agents_and_no_task_sentences() {
    // Scenario: the old chat checks chat names and makes no task.  Step: read the notice. Check the prefix and both sentences.
    const leavingNotice = joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_LEAVING_NOTICE");
    assert.ok(leavingNotice.startsWith("[claude-tmux-team] "));
    assert.ok(leavingNotice.includes("Use the ListAgents tool to check chat names. Do not create a task for this replacement."));
}
test("test_leavingNotice_has_the_prefix_and_the_list_agents_and_no_task_sentences", assert_leavingNotice_has_the_prefix_and_the_list_agents_and_no_task_sentences);

// weak test (1): checks only prompt wording

// weak test (1): checks only prompt wording
