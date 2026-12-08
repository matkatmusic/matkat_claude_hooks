import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

type DispatchValues = Record<string, string | string[]>;

function readDispatchSettings(): { values: Record<string, DispatchValues> } {
    return JSON.parse(readFileSync(`${import.meta.dirname}/../../dispatcher/dispatch.json`, "utf8"));
}

function getTmuxValues(): DispatchValues {
    return readDispatchSettings().values["claude-tmux"] ?? {};
}

function getContextExitValues(): DispatchValues {
    return readDispatchSettings().values["context-exit"];
}

function getTmuxValueKeys(): string[] {
    return [
        "CLAUDE_HOOKS_CLAUDE_TMUX_MODEL",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_MODEL",
        "CLAUDE_HOOKS_CLAUDE_TMUX_DIALOG_WAIT_SECONDS",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HANDOFF_WAIT_SECONDS",
        "CLAUDE_HOOKS_CLAUDE_TMUX_CLOSE_WAIT_SECONDS",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HANDOFF_COMMAND",
        "CLAUDE_HOOKS_CLAUDE_TMUX_TAKEOVER_PROMPT",
        "CLAUDE_HOOKS_CLAUDE_TMUX_SWAP_FAILED_NOTICE",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_SUPERVISOR_PROMPT",
        "CLAUDE_HOOKS_CLAUDE_TMUX_MAIN_TEAM_RULE",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_TEAM_RULE",
    ];
}

function joinValue(valueKey: string): string {
    return [getTmuxValues()[valueKey]].flat().join("\n");
}

function listFieldNames(text: string): string[] {
    const uniqueFieldNames = new Set<string>();
    for (const fieldMatch of text.matchAll(/\{(\w+)\}/g)) {
        uniqueFieldNames.add(fieldMatch[1]);
    }
    const fieldNames: string[] = [];
    for (const fieldName of uniqueFieldNames) {
        fieldNames.push(fieldName);
    }
    return fieldNames.sort();
}

function test_assertTmuxValuesHaveEveryKeyThatTheClaudeTmuxScriptsRead(): void {
    // Scenario: each of the 12 keys of the single chat exists in values["claude-tmux"].
    // Step: for each key, check that the value exists.
    const tmuxValues = getTmuxValues();
    for (const valueKey of getTmuxValueKeys()) {
        assert.notEqual(tmuxValues[valueKey], undefined, `missing key ${valueKey}`);
    }
}

function test_assertTmuxHelperModelIsSonnet(): void {
    // Scenario: a /tmux-new-helper chat with no typed model uses sonnet.
    // Step: read the helper model value. Check that it is "sonnet".
    assert.equal(getTmuxValues()["CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_MODEL"], "sonnet");
}

function test_assertTmuxTextsUseOnlyFieldsThatTheScriptsGive(): void {
    // Scenario: each text uses only the {field} names that the scripts give.
    // Step: join each text. List its {field} names. Check the list.
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_HANDOFF_COMMAND")), ["handoffPath"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_TAKEOVER_PROMPT")), ["handoffPath", "oldChatName"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_SWAP_FAILED_NOTICE")), ["logPath"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE")), ["helperHandles"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_SUPERVISOR_PROMPT")), ["supervisorBaseName", "supervisorHandle"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_MAIN_TEAM_RULE")), ["baseName"]);
    assert.deepEqual(listFieldNames(joinValue("CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_TEAM_RULE")), ["baseName"]);
}

function test_assertTmuxValuesHoldOneLineInEachString(): void {
    // Scenario: no string of the section holds a line break.
    // Step: for each value, put it in a list. Check each string of the list.
    const tmuxValues = getTmuxValues();
    assert.notEqual(Object.keys(tmuxValues).length, 0);
    for (const [valueKey, value] of Object.entries(tmuxValues)) {
        for (const text of [value].flat()) {
            assert.equal(/[\r\n]/.test(text), false, `line break in ${valueKey}`);
        }
    }
}

function test_assertTmuxValuesHaveNoAngleBrackets(): void {
    // Scenario: no string of the section holds < or >.
    // Step: for each value, check each string of the value.
    const tmuxValues = getTmuxValues();
    assert.notEqual(Object.keys(tmuxValues).length, 0);
    for (const [valueKey, value] of Object.entries(tmuxValues)) {
        for (const text of [value].flat()) {
            assert.equal(/[<>]/.test(text), false, `angle bracket in ${valueKey}`);
        }
    }
}

function test_assertTmuxWaitSecondsAreWholeNumbers(): void {
    // Scenario: the three _WAIT_SECONDS values are whole numbers above 0.
    // Step: for each wait key, read the value. Check it is a whole number above 0.
    const tmuxValues = getTmuxValues();
    const waitKeys: string[] = [];
    for (const valueKey of getTmuxValueKeys()) {
        const endsWithWaitSeconds = valueKey.endsWith("_WAIT_SECONDS");
        if (endsWithWaitSeconds) {
            waitKeys.push(valueKey);
        }
    }
    assert.equal(waitKeys.length, 3);
    for (const valueKey of waitKeys) {
        const value = tmuxValues[valueKey];
        assert.equal(typeof value, "string", `${valueKey} is not a string`);
        assert.match(value as string, /^[0-9]+$/, `${valueKey} is not a whole number`);
        assert.ok(Number(value) > 0, `${valueKey} is not above 0`);
    }
}

function test_assertContextExitValuesAreStrings(): void {
    // Scenario: both new context-exit keys are plain strings, because readValue does not join arrays.
    // Step: for each key, check that the value is a string.
    const contextExitValues = getContextExitValues();
    assert.equal(typeof contextExitValues["CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_SWAP_TOAST"], "string");
    assert.equal(typeof contextExitValues["CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_PROMPT_DROP_REASON"], "string");
}

test("test_tmuxValues_have_every_key_that_the_claude_tmux_scripts_read", test_assertTmuxValuesHaveEveryKeyThatTheClaudeTmuxScriptsRead);
test("test_tmuxValues_helper_model_is_sonnet", test_assertTmuxHelperModelIsSonnet);
test("test_tmuxValues_texts_use_only_fields_that_the_scripts_give", test_assertTmuxTextsUseOnlyFieldsThatTheScriptsGive);
test("test_tmuxValues_hold_one_line_in_each_string", test_assertTmuxValuesHoldOneLineInEachString);
test("test_tmuxValues_have_no_angle_brackets", test_assertTmuxValuesHaveNoAngleBrackets);
test("test_tmuxValues_wait_seconds_are_whole_numbers", test_assertTmuxWaitSecondsAreWholeNumbers);
test("test_contextExitValues_have_the_single_chat_toast_and_drop_reason_as_strings", test_assertContextExitValuesAreStrings);
