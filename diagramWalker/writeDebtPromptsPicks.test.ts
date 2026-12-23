import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepoWithFiles, executeDebtCommand } from "./debtCommandsTestHelpers.ts";
// import { buildTypeScriptRepoFiles, listCommandLinesOfText, readFixtureTexts, writePromptTextsOfRepo } from "./writeDebtPromptsTestHelpers.ts";
// import { buildTypeScriptRepoFiles, listCommandLinesOfText, writePromptTextsOfRepo } from "./writeDebtPromptsTestHelpers.ts";
import { buildTypeScriptRepoFiles, listCommandLinesOfText, listLinesWithBoth, writePromptTextsOfRepo } from "./writeDebtPromptsTestHelpers.ts";

// listLinesWithBoth is in writeDebtPromptsTestHelpers.ts: a test file holds only tests.

test("test_the_picks_form_names_the_function_with_its_path_and_its_old_name", { timeout: 300000 }, () => {
    // Make a repo with a snake_case function in a.ts.
    // Write the prompt files with the third argument picks.
    const promptTexts = writePromptTextsOfRepo(buildTypeScriptRepoFiles(), ["picks"]);
    // One line of the prompt file of a.ts holds the path and the old name.
    const lines = listLinesWithBoth(promptTexts["1-a.ts.md"], "<repo>/a.ts", "get_user_name");
    assert.equal(lines.length, 1);
});

test("test_the_picks_form_has_no_rename_command_line", { timeout: 300000 }, () => {
    // Make a repo with a snake_case function in a.ts.
    // Write the prompt files with the third argument picks.
    const promptTexts = writePromptTextsOfRepo(buildTypeScriptRepoFiles(), ["picks"]);
    // No line of the prompt file of a.ts starts with bun: the check command lines are indented.
    const text = promptTexts["1-a.ts.md"];
    assert.deepEqual(listCommandLinesOfText(text), []);
    // The name of the rename program and the word NEW_NAME are not in the text.
    assert.equal(text.includes("renameExportedFunction.ts"), false);
    assert.equal(text.includes("NEW_NAME"), false);
});

test("test_the_picks_form_does_not_tell_the_agent_to_rename_the_function_by_hand", { timeout: 300000 }, () => {
    // Make a repo with a snake_case function in a.ts.
    // Write the prompt files with the third argument picks.
    const promptTexts = writePromptTextsOfRepo(buildTypeScriptRepoFiles(), ["picks"]);
    // The old sentence that asks for a rename in each file is gone.
    assert.equal(promptTexts["1-a.ts.md"].includes("Rename each one with a verb above"), false);
});

// Obsolete: each picks prompt now has the short debt check section (user decision T6).
// test("test_the_picks_form_writes_the_old_prompt_for_a_file_with_no_function_to_rename", { timeout: 300000 }, () => {
//     // Make a repo with a snake_case function in a.ts and a good function in b.ts.
//     // Write the prompt files with the third argument picks.
//     const promptTexts = writePromptTextsOfRepo(buildTypeScriptRepoFiles(), ["picks"]);
//     // The prompt file of b.ts is equal to the prompt file of the old form.
//     assert.equal(promptTexts["2-b.ts.md"], readFixtureTexts("oldFormTypeScript")["2-b.ts.md"]);
// });

test("test_the_picks_form_gives_no_check_command_for_a_file_with_no_function_to_rename", { timeout: 300000 }, () => {
    const promptTexts = writePromptTextsOfRepo(buildTypeScriptRepoFiles(), ["picks"]);
    assert.equal(promptTexts["2-b.ts.md"].includes("checkDebt.ts"), false);
});

test("test_an_unknown_third_argument_stops_the_command_and_writes_no_prompt_file", { timeout: 300000 }, () => {
    // Make a repo with a snake_case function in a.ts.
    const repo = createRepoWithFiles(buildTypeScriptRepoFiles());
    const logPath = executeDebtCommand("findDebtLog.ts", [repo]).stdout.trim();
    // Run the command with a third argument that is not picks.
    const run = executeDebtCommand("writeDebtPrompts.ts", [repo, logPath, "pick"]);
    // The command fails and prints no prompt path.
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
});
