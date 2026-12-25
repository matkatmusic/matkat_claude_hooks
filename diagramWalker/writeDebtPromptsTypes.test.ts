#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildLongFileRepoFiles, buildMixedRepoFiles, readCheckOutput, readPromptOfSource } from "./writeDebtPromptsTypesTestHelpers.ts";

test("test_a_filtered_prompt_gives_the_work_types_to_the_check_command", { timeout: 300000 }, () => {
    assert.match(readPromptOfSource(buildMixedRepoFiles(), ["longFunction"]), /checkDebt\.ts" .+ --types longFunction$/m);
});

test("test_the_check_with_the_longFunction_type_prints_no_function_name_debt", { timeout: 300000 }, () => {
    const output = readCheckOutput(buildMixedRepoFiles(), ["--types", "longFunction", "a.ts"]);
    assert.match(output, /too many lines/);
    assert.doesNotMatch(output, /Function names need a verb/);
});

test("test_a_filtered_prompt_lists_the_test_file_and_the_test_helper_file", { timeout: 300000 }, () => {
    const promptText = readPromptOfSource(buildMixedRepoFiles(), ["longFunction"]);
    assert.match(promptText, /^- <repo>\/a\.test\.ts$/m);
    assert.match(promptText, /^- <repo>\/aTestHelpers\.ts$/m);
});

test("test_a_long_file_gets_a_prompt_when_work_types_are_given", { timeout: 300000 }, () => {
    assert.match(readPromptOfSource(buildLongFileRepoFiles(), ["longFunction"]), /^Fix the style debt of one file/);
});
