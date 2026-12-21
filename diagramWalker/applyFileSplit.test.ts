import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepo } from "../skills/clear-debt-ratchet/renameDebtTestHelper.ts";
import { buildMinimalTestText } from "./debtCommandsTestHelpers.ts";
import { buildLongPythonFileText, buildLongTypeScriptFileText, executeCommandFromDiagramsFolder, listRepoFileNames, readCommandOutput, readRepoFileText, type SplitCommandOutput } from "./applyCommandsTestHelpers.ts";

test("test_a_long_typescript_file_is_cut_and_the_new_file_is_listed", { timeout: 120000 }, () => {
    // Make a repo with one long file and its test file.
    const repo = createRepo({ "a.ts": buildLongTypeScriptFileText(), "a.test.ts": buildMinimalTestText() });
    // Run the split command with the path of the long file in a list of one line.
    const output = readCommandOutput<SplitCommandOutput>(executeCommandFromDiagramsFolder("applyFileSplit.ts", [repo, join(repo, "a.ts")]));
    // The list newFiles holds the two new files of the repo, and leftFiles is empty.
    assert.deepEqual(output.newFiles, [join(repo, "aPart2.ts"), join(repo, "aPart3.ts")]);
    assert.deepEqual(output.leftFiles, []);
});

test("test_the_new_file_of_a_cut_exists_and_the_old_file_is_shorter", { timeout: 120000 }, () => {
    // Make a repo with one long file.
    const repo = createRepo({ "a.ts": buildLongTypeScriptFileText(), "a.test.ts": buildMinimalTestText() });
    const oldLineCount = readRepoFileText(repo, "a.ts").split("\n").length;
    // Run the split command.
    const output = readCommandOutput<SplitCommandOutput>(executeCommandFromDiagramsFolder("applyFileSplit.ts", [repo, join(repo, "a.ts")]));
    // The new file is in the repo, and the old file has fewer lines than before.
    assert.equal(listRepoFileNames(repo).includes(output.newFiles[0].slice(repo.length + 1)), true);
    assert.equal(readRepoFileText(repo, "a.ts").split("\n").length < oldLineCount, true);
});

test("test_an_empty_list_prints_empty_lists_and_changes_no_file", { timeout: 120000 }, () => {
    // Make a repo with one long file.
    const repo = createRepo({ "a.ts": buildLongTypeScriptFileText() });
    const oldText = readRepoFileText(repo, "a.ts");
    // Run the split command with an empty text as the list.
    const output = readCommandOutput<SplitCommandOutput>(executeCommandFromDiagramsFolder("applyFileSplit.ts", [repo, ""]));
    // Both lists are empty, and the file is as it was.
    assert.deepEqual(output, { newFiles: [], leftFiles: [] });
    assert.equal(readRepoFileText(repo, "a.ts"), oldText);
});

test("test_a_file_that_the_program_cannot_cut_is_listed_in_left_files", { timeout: 120000 }, () => {
    // Make a repo with a css file: the program cuts only code files.
    const repo = createRepo({ "a.css": "a {\n}\n" });
    // Run the split command with the path of the css file.
    const output = readCommandOutput<SplitCommandOutput>(executeCommandFromDiagramsFolder("applyFileSplit.ts", [repo, join(repo, "a.css")]));
    // The file is in leftFiles, and newFiles is empty.
    assert.deepEqual(output, { newFiles: [], leftFiles: [join(repo, "a.css")] });
});

test("test_a_file_that_is_not_in_the_list_is_not_cut", { timeout: 120000 }, () => {
    // Make a repo with two long files.
    const repo = createRepo({ "a.ts": buildLongTypeScriptFileText(), "b.ts": buildLongTypeScriptFileText() });
    const oldTextOfB = readRepoFileText(repo, "b.ts");
    // Run the split command with the path of a.ts only.
    readCommandOutput<SplitCommandOutput>(executeCommandFromDiagramsFolder("applyFileSplit.ts", [repo, join(repo, "a.ts")]));
    // The file b.ts is as it was.
    assert.equal(readRepoFileText(repo, "b.ts"), oldTextOfB);
});

test("test_a_long_file_with_a_bad_name_is_cut_and_the_new_file_is_listed", { timeout: 120000 }, () => {
    // Make a repo with a long file that has a snake_case name.
    const repo = createRepo({ "a_b.ts": buildLongTypeScriptFileText() });
    // Run the split command with the path of the long file.
    const output = readCommandOutput<SplitCommandOutput>(executeCommandFromDiagramsFolder("applyFileSplit.ts", [repo, join(repo, "a_b.ts")]));
    // The file is cut: the program does not look at the file name. The new files keep the bad part of the name.
    assert.deepEqual(output.newFiles, [join(repo, "a_bPart2.ts"), join(repo, "a_bPart3.ts")]);
});

test("test_a_long_python_file_is_cut_and_the_new_file_is_listed", { timeout: 120000 }, () => {
    // Make a repo with a long Python file.
    const repo = createRepo({ "a.py": buildLongPythonFileText() });
    // Run the split command with the path of the long file.
    const output = readCommandOutput<SplitCommandOutput>(executeCommandFromDiagramsFolder("applyFileSplit.ts", [repo, join(repo, "a.py")]));
    // The list newFiles holds one new Python file.
    assert.equal(output.newFiles.length, 1);
    assert.equal(output.newFiles[0].endsWith(".py"), true);
});

test("test_a_missing_list_argument_stops_the_command", { timeout: 120000 }, () => {
    // Run the split command with the repo folder only.
    const run = executeCommandFromDiagramsFolder("applyFileSplit.ts", [createRepo({})]);
    // The command fails.
    assert.notEqual(run.status, 0);
});
