import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepo } from "../skills/clear-debt-ratchet/renameDebtTestHelper.ts";
import { buildFilePick, buildFunctionPick, executeCommandFromDiagramsFolder, executeNamePicks, getPythonPickFiles, getTypeScriptPickFiles, listRepoFileNames, readCommandOutput, readRepoFileText, type NamePicksOutput } from "./applyCommandsTestHelpers.ts";

// function buildFunctionPick(repo: string, fileName: string): Record<string, string | number> {
//     return { path: join(repo, fileName), oldName: "get_user_name", newName: "getUserName", line: 1 };
// }

// function buildFilePick(repo: string, fileName: string, newStem: string): Record<string, string> {
//     return { path: join(repo, fileName), newStem };
// }

test("test_a_function_pick_renames_the_function_and_a_use_of_it", { timeout: 120000 }, () => {
    // Make a repo with the function get_user_name in a_b.ts and a use of it in importer.ts.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command with one function pick and no file pick.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [buildFunctionPick(repo, "a_b.ts", "getUserName")], []));
    // The function is renamed in its file and in the file that uses it.
    assert.equal(readRepoFileText(repo, "a_b.ts").includes("export function getUserName()"), true);
    assert.equal(readRepoFileText(repo, "importer.ts").includes("return getUserName();"), true);
    assert.equal(output.functionChangedFiles > 0, true);
});

test("test_a_file_pick_renames_the_file_its_test_file_and_an_import", { timeout: 120000 }, () => {
    // Make a repo with a_b.ts, a_b.test.ts and importer.ts that imports a_b.ts.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command with no function pick and one file pick.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [buildFilePick(repo, "a_b.ts", "userName")]));
    // The file and its test file have the new stem, and the import has the new path.
    assert.deepEqual(listRepoFileNames(repo), ["importer.ts", "userName.test.ts", "userName.ts"]);
    assert.equal(readRepoFileText(repo, "importer.ts").includes('from "./userName.ts"'), true);
    assert.equal(output.renamedFiles, 2);
});

test("test_both_picks_in_one_run_apply_when_the_file_pick_renames_the_file_of_the_function_pick", { timeout: 120000 }, () => {
    // Make a repo with a_b.ts, a_b.test.ts and importer.ts.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command with a function pick for a_b.ts and a file pick for a_b.ts.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [buildFunctionPick(repo, "a_b.ts", "getUserName")], [buildFilePick(repo, "a_b.ts", "userName")]));
    // The function pick applies first, then the file pick: the new file holds the new function name.
    assert.equal(readRepoFileText(repo, "userName.ts").includes("export function getUserName()"), true);
    assert.equal(readRepoFileText(repo, "importer.ts").includes("return getUserName();"), true);
    assert.deepEqual([output.refusedFunctionPicks, output.refusedFileNamePicks], [[], []]);
});

test("test_empty_lists_for_both_picks_change_nothing", { timeout: 120000 }, () => {
    // Make a repo with the three files.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command with the text [] for both picks.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, "[]", "[]"));
    // The files are as they were, and nothing is refused.
    assert.deepEqual(listRepoFileNames(repo), ["a_b.test.ts", "a_b.ts", "importer.ts"]);
    assert.equal(readRepoFileText(repo, "a_b.ts"), getTypeScriptPickFiles()["a_b.ts"]);
    // assert.deepEqual(output, { functionChangedFiles: 0, renamedFiles: 0, leftoverLines: [], oldPythonStems: [], refusedFunctionPicks: [], refusedFileNamePicks: [] });
    assert.deepEqual(output, { functionChangedFiles: 0, renamedFiles: 0, leftoverLines: [], functionLeftoverLines: [], oldPythonStems: [], refusedFunctionPicks: [], refusedFileNamePicks: [] });
});

test("test_empty_text_for_both_picks_changes_nothing", { timeout: 120000 }, () => {
    // Make a repo with the three files.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command with an empty text for both picks.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, "", ""));
    // The files are as they were, and nothing is refused.
    assert.deepEqual(listRepoFileNames(repo), ["a_b.test.ts", "a_b.ts", "importer.ts"]);
    assert.deepEqual(output.refusedFunctionPicks, []);
});

test("test_a_text_with_one_pick_in_json_on_each_line_applies_both_file_picks", { timeout: 120000 }, () => {
    // Make a repo with a_b.ts and a second file with a bad name.
    const repo = createRepo({ ...getTypeScriptPickFiles(), "c_d.ts": "export function getOther(): number {\n    return 2;\n}\n" });
    // Run the pick command with a text that holds one file pick on each line.
    const filePicksText = `${JSON.stringify(buildFilePick(repo, "a_b.ts", "userName"))}\n${JSON.stringify(buildFilePick(repo, "c_d.ts", "otherName"))}`;
    readCommandOutput<NamePicksOutput>(executeNamePicks(repo, "", filePicksText));
    // Both files have a new name.
    assert.deepEqual(listRepoFileNames(repo), ["importer.ts", "otherName.ts", "userName.test.ts", "userName.ts"]);
});

test("test_a_relative_path_is_read_against_the_repo_folder_for_both_kinds", { timeout: 120000 }, () => {
    // Make a repo with the three files.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command from the diagrams folder with relative paths.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [{ path: "a_b.ts", oldName: "get_user_name", newName: "getUserName", line: 1 }], [{ path: "a_b.ts", newStem: "userName" }]));
    // Both picks apply, and nothing is refused.
    assert.equal(readRepoFileText(repo, "userName.ts").includes("export function getUserName()"), true);
    assert.deepEqual([output.refusedFunctionPicks, output.refusedFileNamePicks], [[], []]);
});

test("test_a_missing_picks_argument_stops_the_command", { timeout: 120000 }, () => {
    // Make a repo, and run the pick command with the repo folder and one text only.
    const run = executeCommandFromDiagramsFolder("applyNamePicks.ts", [createRepo({}), "[]"]);
    // The command fails.
    assert.notEqual(run.status, 0);
});

test("test_a_pick_with_a_missing_key_stops_the_command_and_changes_nothing", { timeout: 120000 }, () => {
    // Make a repo with the three files.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command with a file pick that has no newStem.
    const run = executeNamePicks(repo, [], [{ path: join(repo, "a_b.ts") }]);
    // The command fails, and no file changed.
    assert.notEqual(run.status, 0);
    assert.deepEqual(listRepoFileNames(repo), ["a_b.test.ts", "a_b.ts", "importer.ts"]);
});
