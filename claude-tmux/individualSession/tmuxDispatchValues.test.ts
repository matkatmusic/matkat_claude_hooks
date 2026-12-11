import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readDispatchSettings, getTmuxValues, getTmuxValueKeys, getTmuxWaitSecondsKeys, joinValue, listFieldNames } from "./tmuxDispatchValuesTestHelpers.ts";

test("test_tmuxValues_have_every_key_that_the_claude_tmux_scripts_read", (): void => {
    // Scenario: the 12 single chat keys exist in values["claude-tmux"]. Check each value exists.
    const tmuxValues = getTmuxValues();
    for (const valueKey of getTmuxValueKeys()) {
        assert.notEqual(tmuxValues[valueKey], undefined, `missing key ${valueKey}`);
    }
});

test("test_tmuxValues_helper_model_is_sonnet", (): void => {
    // Scenario: a /tmux-new-helper chat with no typed model uses sonnet. Read the helper model. Check "sonnet".
    assert.equal(getTmuxValues()["CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_MODEL"], "sonnet");
});

test("test_tmuxValues_texts_use_only_fields_that_the_scripts_give", (): void => {
    // Scenario: each text uses only {field} names that the scripts give. Join each text. List fields. Check.
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_HANDOFF_COMMAND")), ["handoffPath"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TAKEOVER_PROMPT")), ["handoffPath", "oldChatName"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_SWAP_FAILED_NOTICE")), ["logPath"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE")), ["helperHandles"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_SUPERVISOR_PROMPT")), ["supervisorBaseName", "supervisorHandle"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_MAIN_TEAM_RULE")), ["baseName"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_TEAM_RULE")), ["baseName"]);
});

test("test_tmuxValues_hold_one_line_in_each_string", (): void => {
    // Scenario: no string of the section holds a line break. List each value's strings. Check each one.
    const tmuxValues = getTmuxValues();
    assert.notEqual(Object.keys(tmuxValues).length, 0);
    for (const [valueKey, value] of Object.entries(tmuxValues)) {
        for (const text of [value].flat()) {
            assert.equal(/[\r\n]/.test(text), false, `line break in ${valueKey}`);
        }
    }
});

test("test_tmuxValues_have_no_angle_brackets", (): void => {
    // Scenario: no string of the section holds < or >. Check each string of each value.
    const tmuxValues = getTmuxValues();
    assert.notEqual(Object.keys(tmuxValues).length, 0);
    for (const [valueKey, value] of Object.entries(tmuxValues)) {
        for (const text of [value].flat()) {
            assert.equal(/[<>]/.test(text), false, `angle bracket in ${valueKey}`);
        }
    }
});

test("test_tmuxValues_wait_seconds_are_whole_numbers", (): void => {
    // Scenario: the three _WAIT_SECONDS values are whole numbers above 0. Read each. Check it.
    const tmuxValues = getTmuxValues();
    const waitKeys = getTmuxWaitSecondsKeys();
    assert.equal(waitKeys.length, 3);
    for (const valueKey of waitKeys) {
        const value = tmuxValues[valueKey];
        assert.equal(typeof value, "string", `${valueKey} is not a string`);
        assert.match(value as string, /^[0-9]+$/, `${valueKey} is not a whole number`);
        assert.ok(Number(value) > 0, `${valueKey} is not above 0`);
    }
});

test("test_contextExitValues_have_the_single_chat_toast_and_drop_reason_as_strings", (): void => {
    // Scenario: both context-exit keys are plain strings, because readValue does not join arrays. Check each.
    const contextExitValues = readDispatchSettings().values["context-exit"];
    assert.equal(typeof contextExitValues["CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_SWAP_TOAST"], "string");
    assert.equal(typeof contextExitValues["CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_PROMPT_DROP_REASON"], "string");
});
