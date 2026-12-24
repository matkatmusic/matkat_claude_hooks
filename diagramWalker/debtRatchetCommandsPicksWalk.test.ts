import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { listCommandLinesOfPrompt, readPromptTextOfWalk } from "./debtRenameWalkTestHelpers.ts";
import { listRepoFileNames, readRepoFileText } from "./applyCommandsTestHelpers.ts";
import { executeCommandsWalkStart, executeFixDebtNext, formatFileNamePicks, formatFunctionNamePicks, getBadFileAndFunctionNameFiles, getBadFileNameFiles, getBadFunctionNameFiles, getEmptyAgentValues, getTwoBadFileNameFiles } from "./debtRatchetCommandsWalkTestHelpers.ts";

test("test_a_file_name_pick_renames_the_file_its_test_file_and_an_import", { timeout: 300000 }, () => {
    // Scenario: the agent hands back one file pick, and the walker renames the file, its test file and the import of importer.ts.
    const repo = createRepoWithFiles(getBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsFilePickWalk", repo);
    const secondStop = executeFixDebtNext("commandsFilePickWalk", firstStop.walkFolder, { fileNamePicks: formatFileNamePicks("bad_name.ts", "badName"), functionNamePicks: "[]" });
    assert.equal(secondStop.status, 0, secondStop.stderr);
    const fileNames = listRepoFileNames(repo);
    assert.equal(fileNames.includes("badName.ts"), true);
    assert.equal(fileNames.includes("badName.test.ts"), true);
    assert.equal(fileNames.includes("bad_name.ts"), false);
    assert.equal(readRepoFileText(repo, "importer.ts").includes('from "./badName.ts"'), true);
});

test("test_a_function_name_pick_renames_the_function_and_a_use", { timeout: 300000 }, () => {
    // Scenario: the agent hands back one function pick, and the walker renames the function in functions.ts and its use in useFunctions.ts.
    const repo = createRepoWithFiles(getBadFunctionNameFiles());
    const firstStop = executeCommandsWalkStart("commandsFunctionPickWalk", repo);
    const secondStop = executeFixDebtNext("commandsFunctionPickWalk", firstStop.walkFolder, { fileNamePicks: "[]", functionNamePicks: formatFunctionNamePicks("functions.ts", "get_user_name", "getUserName", 1) });
    assert.equal(secondStop.status, 0, secondStop.stderr);
    assert.equal(readRepoFileText(repo, "functions.ts").includes("export function getUserName()"), true);
    assert.equal(readRepoFileText(repo, "useFunctions.ts").includes("return getUserName();"), true);
});

test("test_both_picks_in_one_lap_rename_the_file_and_the_function_of_the_old_path", { timeout: 300000 }, () => {
    // Scenario: the function pick names the old path of a file that the file pick renames. The function pick applies first.
    const repo = createRepoWithFiles(getBadFileAndFunctionNameFiles());
    const firstStop = executeCommandsWalkStart("commandsBothPicksWalk", repo);
    const picks = { fileNamePicks: formatFileNamePicks("bad_name.ts", "badName"), functionNamePicks: formatFunctionNamePicks("bad_name.ts", "get_user_name", "getUserName", 1) };
    const secondStop = executeFixDebtNext("commandsBothPicksWalk", firstStop.walkFolder, picks);
    assert.equal(secondStop.status, 0, secondStop.stderr);
    assert.equal(readRepoFileText(repo, "badName.ts").includes("export function getUserName()"), true);
    assert.equal(readRepoFileText(repo, "importer.ts").includes('import { getUserName } from "./badName.ts"'), true);
    // Both picks applied, and the repo has no debt left.
    assert.match(secondStop.stdout, /end: complete/);
});

test("test_the_prompt_file_names_the_function_to_pick_and_holds_no_rename_command", { timeout: 300000 }, () => {
    // Scenario: the first stop gives a prompt file for functions.ts. It has the path and the old name, and no bun line.
    const repo = createRepoWithFiles(getBadFunctionNameFiles());
    const firstStop = executeCommandsWalkStart("commandsPromptWalk", repo);
    const promptText = readPromptTextOfWalk(firstStop.stdout);
    assert.equal(promptText.includes("get_user_name"), true);
    assert.equal(promptText.includes(join(repo, "functions.ts")), true);
    assert.deepEqual(listCommandLinesOfPrompt(promptText), []);
});

test("test_empty_texts_for_both_picks_change_no_file", { timeout: 300000 }, () => {
    // Scenario: the agent hands back the text [] twice, and no file changes.
    const repo = createRepoWithFiles(getBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsEmptyTextWalk", repo);
    const secondStop = executeFixDebtNext("commandsEmptyTextWalk", firstStop.walkFolder, getEmptyAgentValues());
    assert.equal(secondStop.status, 0, secondStop.stderr);
    assert.equal(listRepoFileNames(repo).includes("bad_name.ts"), true);
    assert.equal(readRepoFileText(repo, "importer.ts"), getBadFileNameFiles()["importer.ts"]);
});

test("test_empty_lists_for_both_picks_change_no_file", { timeout: 300000 }, () => {
    // Scenario: the agent hands back the empty list [] twice, and the program gets an empty text for each.
    const repo = createRepoWithFiles(getBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsEmptyListWalk", repo);
    const secondStop = executeFixDebtNext("commandsEmptyListWalk", firstStop.walkFolder, { fileNamePicks: [], functionNamePicks: [] });
    assert.equal(secondStop.status, 0, secondStop.stderr);
    assert.equal(listRepoFileNames(repo).includes("bad_name.ts"), true);
});

test("test_a_list_of_texts_with_one_file_pick_on_each_text_renames_both_files", { timeout: 300000 }, () => {
    // Scenario: the walker joins the texts with line breaks, so the program gets one pick on each line.
    const repo = createRepoWithFiles(getTwoBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsTextListWalk", repo);
    const pickTexts = [JSON.stringify({ path: "bad_name.ts", newStem: "badName" }), JSON.stringify({ path: "other_name.ts", newStem: "otherName" })];
    const secondStop = executeFixDebtNext("commandsTextListWalk", firstStop.walkFolder, { fileNamePicks: pickTexts, functionNamePicks: "[]" });
    assert.equal(secondStop.status, 0, secondStop.stderr);
    const fileNames = listRepoFileNames(repo);
    assert.equal(fileNames.includes("badName.ts"), true);
    assert.equal(fileNames.includes("otherName.ts"), true);
});
