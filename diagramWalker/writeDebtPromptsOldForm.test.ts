import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildPythonRepoFiles, buildTypeScriptRepoFiles, readFixtureTexts, writePromptTextsOfRepo } from "./writeDebtPromptsTestHelpers.ts";

test("test_the_old_form_writes_the_same_prompt_files_as_before_for_a_typescript_repo", { timeout: 300000 }, () => {
    // Make a repo with a snake_case function and a file that uses it.
    // Write the prompt files with the old form: no third argument.
    const promptTexts = writePromptTextsOfRepo(buildTypeScriptRepoFiles(), []);
    // The files and their texts are equal to the files that the code wrote before the switch existed.
    assert.deepEqual(promptTexts, readFixtureTexts("oldFormTypeScript"));
});

test("test_the_old_form_writes_the_same_prompt_files_as_before_for_a_python_repo", { timeout: 300000 }, () => {
    // Make a Python repo with a snake_case function and a file that uses it.
    // Write the prompt files with the old form: no third argument.
    const promptTexts = writePromptTextsOfRepo(buildPythonRepoFiles(), []);
    // The files and their texts are equal to the files that the code wrote before the switch existed.
    assert.deepEqual(promptTexts, readFixtureTexts("oldFormPython"));
});
