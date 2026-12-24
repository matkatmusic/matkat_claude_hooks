import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepo } from "../skills/clear-debt-ratchet/renameDebtTestHelper.ts";
import { buildFilePick, buildFunctionPick, executeNamePicks, getPythonPickFiles, getTypeScriptPickFiles, listRefusedPaths, listRepoFileNames, readCommandOutput, readRepoFileText, type NamePicksOutput } from "./applyCommandsTestHelpers.ts";

// function buildFunctionPick(repo: string, fileName: string, newName: string): Record<string, string | number> {
//     return { path: join(repo, fileName), oldName: "get_user_name", newName, line: 1 };
// }

// function buildFilePick(repo: string, fileName: string, newStem: string): Record<string, string> {
//     return { path: join(repo, fileName), newStem };
// }

test("test_a_refused_function_pick_is_listed_and_the_file_pick_still_applies", { timeout: 120000 }, () => {
    // Make a repo with a_b.ts, a_b.test.ts and importer.ts.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command with a function pick whose new name has no verb, and a good file pick.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [buildFunctionPick(repo, "a_b.ts", "userName")], [buildFilePick(repo, "a_b.ts", "userName")]));
    // The function pick is listed with its path, and the file is renamed.
    assert.deepEqual(listRefusedPaths(output.refusedFunctionPicks), [join(repo, "a_b.ts")]);
    assert.equal(listRepoFileNames(repo).includes("userName.ts"), true);
});

test("test_a_refused_file_pick_is_listed_and_the_function_pick_still_applies", { timeout: 120000 }, () => {
    // Make a repo with a_b.ts, a_b.test.ts and importer.ts.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command with a good function pick and a file pick whose stem breaks the naming rule.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [buildFunctionPick(repo, "a_b.ts", "getUserName")], [buildFilePick(repo, "a_b.ts", "a_b2")]));
    // The file pick is listed with its path and a reason, the file keeps its name, and the function is renamed.
    assert.equal(output.refusedFileNamePicks.length, 1);
    assert.equal(output.refusedFileNamePicks[0].refusal.includes("naming rule"), true);
    assert.equal(listRepoFileNames(repo).includes("a_b.ts"), true);
    assert.equal(readRepoFileText(repo, "a_b.ts").includes("export function getUserName()"), true);
});

test("test_a_refused_file_pick_does_not_stop_the_next_file_pick", { timeout: 120000 }, () => {
    // Make a repo with a_b.ts and a second file with a bad name.
    const repo = createRepo({ ...getTypeScriptPickFiles(), "c_d.ts": "export function getOther(): number {\n    return 2;\n}\n" });
    // Run the pick command with a bad pick for a_b.ts, then a good pick for c_d.ts.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [buildFilePick(repo, "a_b.ts", "a_b2"), buildFilePick(repo, "c_d.ts", "otherName")]));
    // The second file is renamed, and only the first pick is listed as refused.
    assert.equal(listRepoFileNames(repo).includes("otherName.ts"), true);
    assert.equal(output.refusedFileNamePicks.length, 1);
});

test("test_the_same_function_pick_handed_back_after_it_applied_is_listed_as_refused", { timeout: 120000 }, () => {
    // Make a repo, and apply a function pick one time.
    const repo = createRepo(getTypeScriptPickFiles());
    const functionPick = buildFunctionPick(repo, "a_b.ts", "getUserName");
    readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [functionPick], []));
    // Run the pick command again with the same function pick.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [functionPick], []));
    // The pick is listed as refused, and the command does not fail.
    assert.equal(output.refusedFunctionPicks.length, 1);
});

test("test_the_same_file_pick_handed_back_after_it_applied_is_listed_as_refused", { timeout: 120000 }, () => {
    // Make a repo, and apply a file pick one time: the old path is gone now.
    const repo = createRepo(getTypeScriptPickFiles());
    const filePick = buildFilePick(repo, "a_b.ts", "userName");
    readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [filePick]));
    // Run the pick command again with the same file pick.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [filePick]));
    // The pick is listed as refused, and the command does not fail.
    assert.equal(output.refusedFileNamePicks.length, 1);
    assert.equal(output.refusedFileNamePicks[0].refusal.includes("does not exist"), true);
});

test("test_a_function_pick_for_a_path_that_no_longer_exists_is_listed_as_refused", { timeout: 120000 }, () => {
    // Make a repo, and rename a_b.ts with a file pick.
    const repo = createRepo(getTypeScriptPickFiles());
    readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [buildFilePick(repo, "a_b.ts", "userName")]));
    // Run the pick command with a function pick for the old path.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [buildFunctionPick(repo, "a_b.ts", "getUserName")], []));
    // The pick is listed as refused with the old path, and the command does not fail.
    assert.deepEqual(listRefusedPaths(output.refusedFunctionPicks), [join(repo, "a_b.ts")]);
});

test("test_a_second_file_pick_with_a_stem_that_the_first_pick_took_is_listed_as_refused", { timeout: 120000 }, () => {
    // Make a repo with a_b.ts and a second file with a bad name.
    const repo = createRepo({ ...getTypeScriptPickFiles(), "c_d.ts": "export function getOther(): number {\n    return 2;\n}\n" });
    // Run the pick command with the same stem for both files.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [buildFilePick(repo, "a_b.ts", "userName"), buildFilePick(repo, "c_d.ts", "userName")]));
    // The first pick applies. The second pick is listed as refused, and c_d.ts keeps its name.
    assert.equal(output.refusedFileNamePicks.length, 1);
    assert.equal(listRepoFileNames(repo).includes("c_d.ts"), true);
});

test("test_two_picks_for_the_same_file_in_one_list_apply_the_first_and_list_the_second", { timeout: 120000 }, () => {
    // Make a repo with a_b.ts, a_b.test.ts and importer.ts.
    const repo = createRepo(getTypeScriptPickFiles());
    // Run the pick command with two file picks for a_b.ts and two different stems.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [buildFilePick(repo, "a_b.ts", "userName"), buildFilePick(repo, "a_b.ts", "otherName")]));
    // The first pick applies. The second pick is listed as refused, because the old path is gone.
    assert.deepEqual(listRepoFileNames(repo), ["importer.ts", "userName.test.ts", "userName.ts"]);
    assert.equal(output.refusedFileNamePicks.length, 1);
});

test("test_a_python_file_pick_with_the_test_prefix_is_listed_as_refused", { timeout: 120000 }, () => {
    // Make a Python repo with a_b.py, test_a_b.py and importer.py.
    const repo = createRepo(getPythonPickFiles());
    // Run the pick command with the stem test_userName: the program adds test_.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [buildFilePick(repo, "a_b.py", "test_userName")]));
    // The pick is listed as refused, and the files keep their names.
    assert.equal(output.refusedFileNamePicks.length, 1);
    assert.deepEqual(listRepoFileNames(repo), ["a_b.py", "importer.py", "test_a_b.py"]);
});

test("test_a_python_file_pick_adds_the_test_prefix_to_the_test_file_and_prints_the_old_stem", { timeout: 120000 }, () => {
    // Make a Python repo with a_b.py, test_a_b.py and importer.py.
    const repo = createRepo(getPythonPickFiles());
    // Run the pick command with the stem userName.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [buildFilePick(repo, "a_b.py", "userName")]));
    // The test file is test_userName.py, and the old module names are in oldPythonStems.
    assert.deepEqual(listRepoFileNames(repo), ["importer.py", "test_userName.py", "userName.py"]);
    assert.deepEqual(output.oldPythonStems, ["a_b", "test_a_b"]);
});

test("test_a_python_function_pick_and_file_pick_in_one_run_apply", { timeout: 120000 }, () => {
    // Make a Python repo with a_b.py, test_a_b.py and importer.py.
    const repo = createRepo(getPythonPickFiles());
    // Run the pick command with a function pick and a file pick for a_b.py.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [buildFunctionPick(repo, "a_b.py", "getUserName")], [buildFilePick(repo, "a_b.py", "userName")]));
    // The new file holds the new function name, and importer.py uses the new module and the new function.
    assert.equal(readRepoFileText(repo, "userName.py").includes("def getUserName():"), true);
    assert.equal(readRepoFileText(repo, "importer.py").includes("from userName import getUserName"), true);
    assert.deepEqual([output.refusedFunctionPicks, output.refusedFileNamePicks], [[], []]);
});
