// The program that renames exported functions from the picks of an agent, one pick at a time.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";
import { validatePick } from "./applyFunctionNamePicks.ts";
import { createFixtureRepo, executeFunctionPicks,executeFunctionPicksText, executeFunctionPicksWithArguments, getFixtureFiles, readFunctionPicksOutput } from "./applyFunctionNamePicksTestHelpers.ts";

test("test_an_empty_list_changes_nothing_and_exits_0", () => {
    // a repo with two files
    const repo = createFixtureRepo();
    // the agent hands back an empty list
    const run = executeFunctionPicks(repo, []);
    // the program exits with 0, prints no refusal and no leftover line, and changes no file
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readFunctionPicksOutput(run), { changedFiles: 0, leftoverLines: [], refused: [] });
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
    assert.equal(readRepoFile(repo, "b.ts"), getFixtureFiles()["b.ts"]);
});

test("test_a_pick_renames_the_function_in_its_file_and_in_the_file_that_uses_it", () => {
    const repo = createFixtureRepo();
    // one pick for getValue in a.ts
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "getValue", newName: "readValue", line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    // the declaration and the use have the new name
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readValue("));
    assert.ok(readRepoFile(repo, "b.ts").includes("import { readValue }"));
    assert.ok(readRepoFile(repo, "b.ts").includes("return readValue();"));
    // no name is refused
    assert.deepEqual(readFunctionPicksOutput(run).refused, []);
});

test("test_the_output_counts_the_changed_files", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "getValue", newName: "readValue", line: 1 }]);
    // a.ts and b.ts change
    assert.equal(readFunctionPicksOutput(run).changedFiles, 2);
});

test("test_the_output_lists_the_leftover_lines_of_the_old_name", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "getValue", newName: "readValue", line: 1 }]);
    // b.ts still has the old name in a string
    assert.deepEqual(readFunctionPicksOutput(run).leftoverLines, [`leftover: b.ts:5: console.log("getValue failed");`]);
});

test("test_a_new_name_without_a_verb_is_listed_as_refused_and_the_files_stay", () => {
    const repo = createFixtureRepo();
    const pick = { path: `${repo}/a.ts`, oldName: "getValue", newName: "valueOfThing", line: 1 };
    const run = executeFunctionPicks(repo, [pick]);
    // exit code 0, one refused pick with a one-line refusal
    assert.equal(run.status, 0, run.stderr);
    const output = readFunctionPicksOutput(run);
    assert.equal(output.refused.length, 1);
    assert.deepEqual({ path: output.refused[0].path, oldName: output.refused[0].oldName, newName: output.refused[0].newName, line: output.refused[0].line }, pick);
    assert.equal(output.refused[0].refusal.includes("\n"), false);
    assert.ok(output.refused[0].refusal.length > 0);
    // no file changes
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
    assert.equal(readRepoFile(repo, "b.ts"), getFixtureFiles()["b.ts"]);
});

test("test_an_empty_new_name_and_a_longer_word_than_a_verb_are_listed_as_refused", () => {
    const repo = createFixtureRepo();
    // 'getter' starts with the letters of get, but get is not a word of its own there
    const run = executeFunctionPicks(repo, [
        { path: `${repo}/a.ts`, oldName: "getValue", newName: "", line: 1 },
        { path: `${repo}/a.ts`, oldName: "getValue", newName: "getter", line: 1 },
    ]);
    assert.equal(run.status, 0, run.stderr);
    // all picks are refused, so no file changes
    assert.equal(readFunctionPicksOutput(run).refused.length, 2);
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_a_new_name_equal_to_the_old_name_is_listed_as_refused", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "getValue", newName: "getValue", line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readFunctionPicksOutput(run).refused.length, 1);
});

test("test_a_new_name_that_the_file_already_has_is_listed_as_refused", () => {
    const repo = createFixtureRepo();
    // a.ts already has getOther
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "getValue", newName: "getOther", line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readFunctionPicksOutput(run).refused.length, 1);
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_a_refused_pick_does_not_stop_the_next_pick", () => {
    const repo = createFixtureRepo();
    // the first pick is refused, the second pick is good
    const run = executeFunctionPicks(repo, [
        { path: `${repo}/a.ts`, oldName: "getValue", newName: "valueOfThing", line: 1 },
        { path: `${repo}/a.ts`, oldName: "getOther", newName: "readOther", line: 4 },
    ]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readFunctionPicksOutput(run).refused.length, 1);
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readOther("));
    assert.ok(readRepoFile(repo, "a.ts").includes("export function getValue("));
});

test("test_two_picks_in_the_same_file_both_apply", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [
        { path: `${repo}/a.ts`, oldName: "getValue", newName: "readValue", line: 1 },
        { path: `${repo}/a.ts`, oldName: "getOther", newName: "readOther", line: 4 },
    ]);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readValue("));
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readOther("));
    assert.deepEqual(readFunctionPicksOutput(run).refused, []);
});

test("test_a_second_pick_reads_the_file_that_the_first_pick_changed", () => {
    const repo = createFixtureRepo();
    // the first pick changes b.ts through its import, the second pick renames a function of b.ts
    const run = executeFunctionPicks(repo, [
        { path: `${repo}/a.ts`, oldName: "getValue", newName: "readValue", line: 1 },
        { path: `${repo}/b.ts`, oldName: "getTotal", newName: "readTotal", line: 2 },
    ]);
    assert.equal(run.status, 0, run.stderr);
    // b.ts has both new names
    assert.ok(readRepoFile(repo, "b.ts").includes("import { readValue }"));
    assert.ok(readRepoFile(repo, "b.ts").includes("export function readTotal("));
});

test("test_a_function_that_is_not_exported_gets_the_new_name", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "getHidden", newName: "readHidden", line: 7 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readFunctionPicksOutput(run).refused, []);
    assert.ok(readRepoFile(repo, "a.ts").includes("function readHidden("));
});

// The program renames methods now.
// test("test_a_method_is_listed_as_refused", () => {
//     const repo = createFixtureRepo();
//     const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "openLid", newName: "readLid" }]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.equal(readFunctionPicksOutput(run).refused.length, 1);
//     assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
// });
test("test_a_method_gets_the_new_name", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "openLid", newName: "readLid", line: 11 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readFunctionPicksOutput(run).refused.length, 0);
    assert.ok(readRepoFile(repo, "a.ts").includes("readLid"));
});

test("test_an_old_name_that_the_file_does_not_have_is_listed_as_refused", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "getMissing", newName: "readMissing", line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readFunctionPicksOutput(run).refused.length, 1);
});

test("test_the_same_pick_handed_back_after_it_was_applied_is_listed_as_refused", () => {
    const repo = createFixtureRepo();
    const pick = { path: `${repo}/a.ts`, oldName: "getValue", newName: "readValue", line: 1 };
    executeFunctionPicks(repo, [pick]);
    // the old name is gone, so the same pick is refused and the file does not change again
    const textAfterFirstRun = readRepoFile(repo, "a.ts");
    const run = executeFunctionPicks(repo, [pick]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readFunctionPicksOutput(run).refused.length, 1);
    assert.equal(readRepoFile(repo, "a.ts"), textAfterFirstRun);
});

test("test_a_python_pick_renames_the_function_and_its_importer", () => {
    const repo = createRepo({ "mod.py": "def userCheck():\n    return 1\n", "use.py": "from mod import userCheck\nuserCheck()\n" });
    const run = executeFunctionPicks(repo, [{ path: `${repo}/mod.py`, oldName: "userCheck", newName: "validateUser", line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.py"), "def validateUser():\n    return 1\n");
    assert.equal(readRepoFile(repo, "use.py"), "from mod import validateUser\nvalidateUser()\n");
});

test("test_a_test_function_of_a_python_test_file_is_renamed", () => {
    const repo = createRepo({ "test_mod.py": "def test_value_is_one():\n    assert 1 == 1\n" });
    const run = executeFunctionPicks(repo, [{ path: `${repo}/test_mod.py`, oldName: "test_value_is_one", newName: "test_validateValueIsOne", line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readFunctionPicksOutput(run).refused, []);
    assert.equal(readRepoFile(repo, "test_mod.py"), "def test_validateValueIsOne():\n    assert 1 == 1\n");
});

// The program renames methods now.
// test("test_a_python_method_is_listed_as_refused", () => {
//     const repo = createRepo({ "mod.py": "class Box:\n    def openLid(self):\n        return 1\n" });
//     const run = executeFunctionPicks(repo, [{ path: `${repo}/mod.py`, oldName: "openLid", newName: "readLid" }]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.equal(readFunctionPicksOutput(run).refused.length, 1);
// });
test("test_a_pick_with_no_line_is_refused_and_the_other_pick_applies", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: "a.ts", oldName: "getValue", newName: "readValue" }, { path: "a.ts", oldName: "getOther", newName: "readOther", line: 4 }]);
    assert.equal(run.status, 0, run.stderr);
    const refused = readFunctionPicksOutput(run).refused;
    assert.equal(refused.length, 1);
    assert.match(refused[0].refusal, /give the line/);
    assert.ok(readRepoFile(repo, "a.ts").includes("export function getValue("));
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readOther("));
});

test("test_a_line_that_is_not_a_number_throws", () => {
    const pick = { path: "a.ts", oldName: "getValue", newName: "readValue", line: "178" };
    assert.throws(validatePick.bind(null, pick), /line must be a number/);
});

test("test_a_python_method_gets_the_new_name", () => {
    const repo = createRepo({ "mod.py": "class Box:\n    def openLid(self):\n        return 1\n" });
    const run = executeFunctionPicks(repo, [{ path: `${repo}/mod.py`, oldName: "openLid", newName: "readLid", line: 2 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.py"), "class Box:\n    def readLid(self):\n        return 1\n");
});

test("test_a_path_with_a_space_is_renamed", () => {
    const repo = createRepo({ "my folder/a.ts": getFixtureFiles()["a.ts"] });
    const run = executeFunctionPicks(repo, [{ path: `${repo}/my folder/a.ts`, oldName: "getValue", newName: "readValue", line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readRepoFile(repo, "my folder/a.ts").includes("export function readValue("));
});

test("test_the_repo_folder_argument_decides_the_repo_when_the_cwd_is_another_repo", () => {
    // two repos with the same file names
    const repo = createFixtureRepo();
    const otherRepo = createFixtureRepo();
    // the program runs in the other repo, and the first argument names the first repo
    const picks = JSON.stringify([{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }]);
    const run = executeFunctionPicksWithArguments([repo, picks], otherRepo);
    assert.equal(run.status, 0, run.stderr);
    // the file of the repo folder is renamed and the other repo does not change
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readValue("));
    assert.equal(readRepoFile(otherRepo, "a.ts"), getFixtureFiles()["a.ts"]);
    assert.equal(readRepoFile(otherRepo, "b.ts"), getFixtureFiles()["b.ts"]);
});

test("test_a_missing_repo_folder_argument_throws_and_changes_nothing", () => {
    const repo = createFixtureRepo();
    // no arguments at all, run in the repo
    const run = executeFunctionPicksWithArguments([], repo);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_a_missing_picks_argument_throws_and_changes_nothing", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicksWithArguments([repo], repo);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_a_relative_path_is_read_against_the_repo_folder", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readValue("));
});

test("test_a_new_name_with_a_quote_and_a_line_break_is_listed_as_refused_in_valid_json", () => {
    const repo = createFixtureRepo();
    const newName = 'read"Value\nnext';
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "getValue", newName, line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    const output = readFunctionPicksOutput(run);
    assert.equal(output.refused.length, 1);
    assert.equal(output.refused[0].newName, newName);
});

test("test_text_that_is_not_json_throws_and_changes_nothing", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicksText(repo, "getValue readValue");
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_a_pick_with_a_missing_key_throws_and_changes_nothing", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: `${repo}/a.ts`, oldName: "getValue", line: 1 }]);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_an_empty_text_changes_nothing_and_exits_0", () => {
    // the walker gives an empty argument when the agent hands back a real empty list
    const repo = createFixtureRepo();
    const run = executeFunctionPicksText(repo, "");
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readFunctionPicksOutput(run), { changedFiles: 0, leftoverLines: [], refused: [] });
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_a_text_with_one_pick_in_json_on_each_line_renames_both_functions", () => {
    // the walker joins a list of texts with line breaks
    const repo = createFixtureRepo();
    const firstPickText = JSON.stringify({ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 });
    const secondPickText = JSON.stringify({ path: "a.ts", oldName: "getOther", newName: "readOther", line: 4 });
    const run = executeFunctionPicksText(repo, `${firstPickText}\n${secondPickText}`);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readValue("));
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readOther("));
});

test("test_a_text_with_one_pick_object_and_no_list_renames_the_function", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicksText(repo, JSON.stringify({ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }));
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readValue("));
});

test("test_the_text_null_throws_and_changes_nothing", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicksText(repo, "null");
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_a_list_with_null_as_a_pick_throws_and_changes_nothing", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }, null]);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_a_list_in_a_list_throws_and_changes_nothing", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicksText(repo, JSON.stringify([[{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }]]));
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
});

test("test_a_pick_with_an_extra_key_is_applied", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1, reason: "the name has no verb" }]);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readRepoFile(repo, "a.ts").includes("export function readValue("));
});

test("test_a_new_name_with_a_comma_and_a_brace_is_listed_as_refused_in_valid_json", () => {
    const repo = createFixtureRepo();
    const newName = "read,Value}{";
    const run = executeFunctionPicks(repo, [{ path: "a.ts", oldName: "getValue", newName, line: 1 }]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readFunctionPicksOutput(run).refused[0].newName, newName);
});

test("test_a_list_with_a_bad_second_pick_changes_no_file", () => {
    // the first pick is valid, the second pick has no newName: the check of all picks comes before the first rename
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }, { path: "a.ts", oldName: "getOther", line: 4 }]);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
    assert.equal(readRepoFile(repo, "b.ts"), getFixtureFiles()["b.ts"]);
});

test("test_a_pick_for_a_file_that_does_not_exist_throws", () => {
    const repo = createFixtureRepo();
    const run = executeFunctionPicks(repo, [{ path: `${repo}/missing.ts`, oldName: "getValue", newName: "readValue", line: 1 }]);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
});
