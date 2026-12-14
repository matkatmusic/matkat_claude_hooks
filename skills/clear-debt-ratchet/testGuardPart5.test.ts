#!/usr/bin/env bun
// A test that gets a new name in a file that gets a new path.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findTestChanges } from "./testGuardPart4.ts";
import { formatPythonTests, formatScriptTests, listRestoredPaths } from "./testGuardTestHelpers.ts";

test("test_a_shared_test_renamed_in_a_renamed_script_file_is_kept", () => {
    // both files get a new path, and the second shared test gets a new name
    const before = { "old-a.test.ts": formatScriptTests(["main", "a1"]), "old-b.test.ts": formatScriptTests(["main", "b1"]) };
    const after = { "oldA.test.ts": formatScriptTests(["main", "a1"]), "oldB.test.ts": formatScriptTests(["mainOfB", "b1"]) };
    assert.deepEqual(findTestChanges(before, after), { filePaths: [], lines: [] });
});

test("test_a_shared_test_renamed_in_a_renamed_python_file_is_kept", () => {
    // the same change with Python files
    const before = { "test_old_a.py": formatPythonTests(["test_main", "test_a1"]), "test_old_b.py": formatPythonTests(["test_main", "test_b1"]) };
    const after = { "test_oldA.py": formatPythonTests(["test_main", "test_a1"]), "test_oldB.py": formatPythonTests(["test_main_of_b", "test_b1"]) };
    assert.deepEqual(findTestChanges(before, after), { filePaths: [], lines: [] });
});

test("test_a_shared_test_that_is_the_only_test_of_a_renamed_file_is_kept", () => {
    // no other test links the old path to the new one, so only the file name rule does
    const before = { "test_old_a.py": formatPythonTests(["test_main"]), "test_old_b.py": formatPythonTests(["test_main"]) };
    const after = { "test_oldA.py": formatPythonTests(["test_main"]), "test_oldB.py": formatPythonTests(["test_main_of_b"]) };
    assert.deepEqual(findTestChanges(before, after), { filePaths: [], lines: [] });
});

test("test_a_shared_test_renamed_in_a_file_with_a_picked_name_is_kept", () => {
    // the new path does not come from the file name rule, so the moved test b1 links it
    const before = { "old-a.test.ts": formatScriptTests(["main", "a1"]), "old-b.test.ts": formatScriptTests(["main", "b1"]) };
    const after = { "oldA.test.ts": formatScriptTests(["main", "a1"]), "picked.test.ts": formatScriptTests(["mainOfB", "b1"]) };
    assert.deepEqual(findTestChanges(before, after), { filePaths: [], lines: [] });
});

test("test_a_lap_that_renames_splits_and_adds_tests_is_kept", () => {
    // cut down from a real run: two renames, one shared test renamed, and split files with new tests
    const before = { "test_cloud_sync.py": formatPythonTests(["test_main", "test_save", "test_ask"]), "test_speaker_turns.py": formatPythonTests(["test_main", "test_join", "test_select"]) };
    const after = {
        "test_cloudSync.py": formatPythonTests(["test_main", "test_save"]),
        "test_cloudSyncAnswers.py": formatPythonTests(["test_ask", "test_collect_new"]),
        "test_speakerTurns.py": formatPythonTests(["test_turns_main", "test_join"]),
        "test_speakerTurnsSnippets.py": formatPythonTests(["test_select", "test_select_new"]),
    };
    assert.deepEqual(findTestChanges(before, after), { filePaths: [], lines: [] });
});

test("test_a_removed_shared_copy_is_flagged_when_the_other_renamed_file_gets_a_new_test", () => {
    // the second copy is gone, and the new test is in the file of the first copy
    const before = { "test_old_a.py": formatPythonTests(["test_main", "test_a1"]), "test_old_b.py": formatPythonTests(["test_main", "test_b1"]) };
    const after = { "test_oldA.py": formatPythonTests(["test_main", "test_a1", "test_new"]), "test_oldB.py": formatPythonTests(["test_b1"]) };
    // // known limit: the files of the first copy come back too, the shared name links them to the second
    // assert.deepEqual(listRestoredPaths(before, after), ["test_oldA.py", "test_oldB.py", "test_old_a.py", "test_old_b.py"]);
    assert.deepEqual(listRestoredPaths(before, after), ["test_old_a.py", "test_old_b.py"]);
});

test("test_a_renamed_file_that_drops_a_test_with_its_own_name_is_flagged", () => {
    // a1 is in one file only, so a new name does not excuse it
    const before = { "old-a.test.ts": formatScriptTests(["keep", "a1"]) };
    const after = { "oldA.test.ts": formatScriptTests(["keep", "other"]) };
    // assert.deepEqual(listRestoredPaths(before, after), ["old-a.test.ts", "oldA.test.ts"]);
    assert.deepEqual(listRestoredPaths(before, after), ["old-a.test.ts"]);
});

test("test_a_new_name_in_an_unrelated_old_file_does_not_excuse_a_removed_copy", () => {
    // the file c took no test of the removed file
    const before = { "a.test.ts": formatScriptTests(["main", "a1"]), "b.test.ts": formatScriptTests(["main"]), "c.test.ts": formatScriptTests(["c1"]) };
    const after = { "b.test.ts": formatScriptTests(["main"]), "c.test.ts": formatScriptTests(["c1", "new"]) };
    assert.deepEqual(listRestoredPaths(before, after), ["a.test.ts"]);
});

test("test_a_new_name_in_an_unrelated_new_file_does_not_excuse_a_removed_copy", () => {
    // the new file c took no test of the removed file, and its name is not the rule name
    const before = { "a.test.ts": formatScriptTests(["main", "a1"]), "b.test.ts": formatScriptTests(["main"]) };
    const after = { "b.test.ts": formatScriptTests(["main"]), "c.test.ts": formatScriptTests(["new"]) };
    assert.deepEqual(listRestoredPaths(before, after), ["a.test.ts"]);
});

test("test_a_removed_file_whose_name_has_no_rule_name_is_flagged", () => {
    // the naming rule has no form for 2a.test.ts
    const before = { "2a.test.ts": formatScriptTests(["main", "x"]), "b.test.ts": formatScriptTests(["main"]) };
    const after = { "b.test.ts": formatScriptTests(["main"]) };
    assert.deepEqual(listRestoredPaths(before, after), ["2a.test.ts"]);
});

test("test_one_new_name_excuses_only_one_of_two_lost_copies_in_renamed_files", () => {
    // x renames its copy, and y removes its copy
    const before = { "old-x.test.ts": formatScriptTests(["main", "x1"]), "old-y.test.ts": formatScriptTests(["main", "y1"]) };
    const after = { "oldX.test.ts": formatScriptTests(["mainOfX", "x1"]), "oldY.test.ts": formatScriptTests(["y1"]) };
    // assert.deepEqual(listRestoredPaths(before, after), ["old-y.test.ts", "oldY.test.ts"]);
    assert.deepEqual(listRestoredPaths(before, after), ["old-y.test.ts"]);
});

test("test_one_new_name_excuses_only_one_of_two_lost_copies", () => {
    // x renames its copy, and y removes its copy
    const before = { "x.test.ts": formatScriptTests(["main", "x1"]), "y.test.ts": formatScriptTests(["main", "y1"]) };
    const after = { "x.test.ts": formatScriptTests(["mainOfX", "x1"]), "y.test.ts": formatScriptTests(["y1"]) };
    assert.deepEqual(listRestoredPaths(before, after), ["y.test.ts"]);
});
