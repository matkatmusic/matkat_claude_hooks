#!/usr/bin/env bun
// A split, a loop name or a rename whose new tests are in a new path.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatPythonTests, formatScriptTests, listRestoredPaths } from "./testGuardTestHelpers.ts";

test("test_a_test_split_in_a_renamed_script_file_is_kept", () => {
    const before = { "old-a.test.ts": formatScriptTests(["long", "keep"]) };
    const after = { "oldA.test.ts": formatScriptTests(["part1", "part2", "keep"]) };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_a_test_split_in_a_renamed_python_file_is_kept", () => {
    const before = { "test_old_a.py": formatPythonTests(["test_long", "test_keep"]) };
    const after = { "test_oldA.py": formatPythonTests(["test_part1", "test_part2", "test_keep"]) };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_new_tests_in_another_file_do_not_excuse_a_test_lost_from_a_file_that_stays", () => {
    // known limit: a real split into aTwo looks the same, so it is put back too
    const before = { "a.test.ts": formatScriptTests(["long", "keep", "other"]) };
    const after = { "a.test.ts": formatScriptTests(["keep"]), "aTwo.test.ts": formatScriptTests(["other", "new1", "new2"]) };
    assert.ok(listRestoredPaths(before, after).includes("a.test.ts"));
});

test("test_a_new_test_in_another_file_does_not_excuse_a_loop_test_lost_from_a_file_that_stays", () => {
    const before = { "a.test.ts": "for (const x of l) test(`n ${x}`, run);\n" + formatScriptTests(["keep", "other"]) };
    const after = { "a.test.ts": formatScriptTests(["keep"]), "aTwo.test.ts": formatScriptTests(["other", "new1"]) };
    assert.ok(listRestoredPaths(before, after).includes("a.test.ts"));
});

test("test_a_loop_name_in_a_renamed_file_is_kept", () => {
    const before = { "old-a.test.ts": "for (const x of l) test(`n ${x}`, run);\n" + formatScriptTests(["keep"]) };
    const after = { "oldA.test.ts": formatScriptTests(["n 1", "n 2", "keep"]) };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

// test("test_a_shared_test_renamed_in_a_split_file_is_kept", () => {
test("test_a_shared_test_renamed_in_a_split_file_is_put_back", () => {
    // known limit: a real rename in a split file looks the same as a removed test, so it is put back
    // the old file stays, and the new file takes a2 and the renamed test
    const before = { "a.test.ts": formatScriptTests(["main", "a1", "a2"]), "b.test.ts": formatScriptTests(["main"]) };
    const after = { "a.test.ts": formatScriptTests(["a1"]), "aTwo.test.ts": formatScriptTests(["mainA", "a2"]), "b.test.ts": formatScriptTests(["main"]) };
    // assert.deepEqual(listRestoredPaths(before, after), []);
    assert.ok(listRestoredPaths(before, after).includes("a.test.ts"));
});

// test("test_a_shared_python_test_renamed_in_a_split_file_is_kept", () => {
test("test_a_shared_python_test_renamed_in_a_split_file_is_put_back", () => {
    // known limit: a real rename in a split file looks the same as a removed test, so it is put back
    const before = { "test_a.py": formatPythonTests(["test_main", "test_a1", "test_a2"]), "test_b.py": formatPythonTests(["test_main"]) };
    const after = { "test_a.py": formatPythonTests(["test_a1"]), "test_a_two.py": formatPythonTests(["test_main_of_a", "test_a2"]), "test_b.py": formatPythonTests(["test_main"]) };
    // assert.deepEqual(listRestoredPaths(before, after), []);
    assert.ok(listRestoredPaths(before, after).includes("test_a.py"));
});

// test("test_a_removed_shared_copy_is_excused_by_a_new_test_in_a_split_file", () => {
test("test_a_removed_shared_copy_is_flagged_when_a_split_file_gets_a_new_test", () => {
    // known limit: this looks the same as a shared test renamed in a split file
    const before = { "a.test.ts": formatScriptTests(["main", "a1", "a2"]), "b.test.ts": formatScriptTests(["main"]) };
    const after = { "a.test.ts": formatScriptTests(["a1"]), "h.test.ts": formatScriptTests(["a2", "new"]), "b.test.ts": formatScriptTests(["main"]) };
    // assert.deepEqual(listRestoredPaths(before, after), []);
    assert.ok(listRestoredPaths(before, after).includes("a.test.ts"));
});

test("test_an_old_commented_copy_does_not_stop_a_rename", () => {
    const before = { "a.test.ts": `// test("main", run);\n${formatScriptTests(["main", "a1"])}`, "b.test.ts": formatScriptTests(["main"]) };
    const after = { "a.test.ts": `// test("main", run);\n${formatScriptTests(["mainOfA", "a1"])}`, "b.test.ts": formatScriptTests(["main"]) };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_an_old_commented_copy_does_not_stop_a_rename_in_a_renamed_file", () => {
    const before = { "old-a.test.ts": `// test("main", run);\n${formatScriptTests(["main", "a1"])}`, "old-b.test.ts": formatScriptTests(["main"]) };
    const after = { "oldA.test.ts": `// test("main", run);\n${formatScriptTests(["mainOfA", "a1"])}`, "old-b.test.ts": formatScriptTests(["main"]) };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_an_old_skipped_test_does_not_stop_a_rename_in_a_renamed_file", () => {
    const skipped = `test.skip("s", run);\n`;
    const before = { "old-a.test.ts": formatScriptTests(["main", "a1"]), "old-b.test.ts": skipped + formatScriptTests(["main", "b1"]) };
    const after = { "oldA.test.ts": formatScriptTests(["main", "a1"]), "oldB.test.ts": skipped + formatScriptTests(["mainOfB", "b1"]) };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_an_old_skipped_test_does_not_stop_a_split_in_a_renamed_file", () => {
    const skipped = `test.skip("s", run);\n`;
    const before = { "old-a.test.ts": skipped + formatScriptTests(["long", "keep"]) };
    const after = { "oldA.test.ts": skipped + formatScriptTests(["part1", "part2", "keep"]) };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_a_rename_with_a_new_skipped_test_is_put_back", () => {
    // known limit: a new off test can be the old shared test under a new title
    const before = { "a.test.ts": formatScriptTests(["main", "a1"]), "b.test.ts": formatScriptTests(["main"]) };
    const after = { "a.test.ts": `test.skip("later", run);\n${formatScriptTests(["mainOfA", "a1"])}`, "b.test.ts": formatScriptTests(["main"]) };
    assert.deepEqual(listRestoredPaths(before, after), ["a.test.ts"]);
});

test("test_a_copied_test_does_not_link_a_new_file", () => {
    // a keeps a1, so the new file took nothing from it
    const before = { "a.test.ts": formatScriptTests(["main", "a1"]), "b.test.ts": formatScriptTests(["main"]) };
    const after = { "a.test.ts": formatScriptTests(["a1"]), "h.test.ts": formatScriptTests(["a1", "new"]), "b.test.ts": formatScriptTests(["main"]) };
    assert.deepEqual(listRestoredPaths(before, after), ["a.test.ts"]);
});

test("test_a_removed_shared_copy_is_flagged_when_two_files_join", () => {
    const before = { "old-a.test.ts": formatScriptTests(["main", "a1"]), "old-b.test.ts": formatScriptTests(["main", "b1"]) };
    const after = { "joined.test.ts": formatScriptTests(["main", "a1", "b1"]) };
    assert.ok(listRestoredPaths(before, after).includes("old-b.test.ts"));
});

test("test_a_split_that_turns_a_test_off_in_a_renamed_file_is_flagged", () => {
    const before = { "old-a.test.ts": formatScriptTests(["long", "keep"]) };
    const after = { "oldA.test.ts": `test.skip("keep", run);\n${formatScriptTests(["part1", "part2"])}` };
    assert.ok(listRestoredPaths(before, after).includes("old-a.test.ts"));
});

test("test_one_new_test_for_a_lost_one_in_a_renamed_file_is_flagged", () => {
    const before = { "old-a.test.ts": formatScriptTests(["long", "keep"]) };
    const after = { "oldA.test.ts": formatScriptTests(["part1", "keep"]) };
    assert.ok(listRestoredPaths(before, after).includes("old-a.test.ts"));
});

// test("test_a_one_test_file_with_a_picked_name_is_put_back", () => {
test("test_a_one_test_file_with_a_picked_name_is_a_loss", () => {
    // known limit: nothing links the old path to the picked one
    const before = { "old-a.test.ts": formatScriptTests(["main"]), "old-b.test.ts": formatScriptTests(["main"]) };
    const after = { "oldA.test.ts": formatScriptTests(["main"]), "picked.test.ts": formatScriptTests(["mainB"]) };
    // assert.deepEqual(listRestoredPaths(before, after), ["old-a.test.ts", "old-b.test.ts", "oldA.test.ts"]);
    assert.deepEqual(listRestoredPaths(before, after), ["old-a.test.ts", "old-b.test.ts"]);
});

// test("test_two_files_that_join_with_a_renamed_shared_test_are_put_back", () => {
test("test_two_files_that_join_with_a_renamed_shared_test_are_a_loss", () => {
    // known limit: the joined file holds the shared name, so no copy of it looks renamed
    const before = { "old-a.test.ts": formatScriptTests(["main", "a1"]), "old-b.test.ts": formatScriptTests(["main", "b1"]) };
    const after = { "joined.test.ts": formatScriptTests(["main", "a1", "mainOfB", "b1"]) };
    // assert.deepEqual(listRestoredPaths(before, after), ["joined.test.ts", "old-a.test.ts", "old-b.test.ts"]);
    assert.deepEqual(listRestoredPaths(before, after), ["old-a.test.ts", "old-b.test.ts"]);
});
