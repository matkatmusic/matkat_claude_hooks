#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { createSubmoduleGuardRepo, listRestoredPaths, writeRejectedText } from "./testGuardTestHelpers.ts";
import { listRestoredPaths } from "./testGuardTestHelpers.ts";

test("test_a_commented_out_test_that_is_turned_on_restores_the_file", () => {
    // the job turns a pruned test on
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `// test("a", run);\n` }, { "a.test.ts": `test("a", run);\n` }), ["a.test.ts"]);
});

test("test_a_deleted_test_restores_the_file", () => {
    // the job removes one of two tests
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\ntest("b", run);\n` }, { "a.test.ts": `test("a", run);\n` }), ["a.test.ts"]);
});

test("test_a_test_moved_to_a_part2_file_is_kept", () => {
    // the job splits the test file
    const before = { "a.test.ts": `test("a", run);\ntest("b", run);\n` };
    const after = { "a.test.ts": `test("a", run);\n`, "aPart2.test.ts": `test("b", run);\n` };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_a_renamed_test_restores_the_file", () => {
    // the job gives a test another name
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\n` }, { "a.test.ts": `test("b", run);\n` }), ["a.test.ts"]);
});

test("test_a_flattened_describe_block_with_its_name_in_the_title_is_kept", () => {
    // the block name moves to the start of the test name
    const before = { "a.test.ts": `describe("live set", () => { test("a", run); });\n` };
    assert.deepEqual(listRestoredPaths(before, { "a.test.ts": `test("live set a", run);\n` }), []);
});

test("test_a_flattened_describe_block_that_loses_its_name_restores_the_file", () => {
    // the block name is gone
    const before = { "a.test.ts": `describe("live set", () => { test("a", run); });\n` };
    assert.deepEqual(listRestoredPaths(before, { "a.test.ts": `test("a", run);\n` }), ["a.test.ts"]);
});

test("test_an_added_skip_restores_the_file", () => {
    // test becomes test.skip
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\n` }, { "a.test.ts": `test.skip("a", run);\n` }), ["a.test.ts"]);
});

test("test_a_file_with_no_live_test_before_and_after_is_kept", () => {
    // only the comment text changes
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `// test("a", run);\n` }, { "a.test.ts": `// old\n// test("a", run);\n` }), []);
});

test("test_a_new_file_with_new_tests_is_kept", () => {
    // the job writes a new test file
    assert.deepEqual(listRestoredPaths({}, { "a.test.ts": `test("a", run);\n` }), []);
});

test("test_loop_made_tests_that_move_into_subtests_of_one_test_are_kept", () => {
    // the template titles move to a helper file as subtests
    const before = { "a.test.ts": "for (const name of names)\n    test(`${name}: x`, run);\n" };
    const after = { "a.test.ts": `test("all", run);\n`, "aTestHelpers.ts": "for (const name of names)\n    await t.test(`${name}: x`, run);\n" };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_loop_made_tests_that_become_one_test_with_a_loop_are_kept", () => {
    // the loop moves inside a test with a new name
    const before = { "a.test.ts": "for (const id of ids)\n    test(`bad id ${id}`, run);\n" };
    assert.deepEqual(listRestoredPaths(before, { "a.test.ts": `test("bad ids", () => { for (const id of ids) run(id); });\n` }), []);
});

test("test_loop_made_tests_with_no_new_test_in_the_file_restore_the_file", () => {
    // the loop goes away and nothing takes its place
    const before = { "a.test.ts": "test(\"b\", run);\nfor (const id of ids)\n    test(`bad id ${id}`, run);\n" };
    assert.deepEqual(listRestoredPaths(before, { "a.test.ts": `test("b", run);\n` }), ["a.test.ts"]);
});

test("test_named_tests_that_become_one_table_loop_restore_the_file", () => {
    // the names move into data, so the check cannot see them
    const before = { "a.test.ts": `test("a", run);\ntest("b", run);\n` };
    const after = { "a.test.ts": `for (const name of ["a", "b"])\n    test(name, run);\n` };
    assert.deepEqual(listRestoredPaths(before, after), ["a.test.ts"]);
});

test("test_a_new_name_for_a_name_that_two_tests_share_is_kept", () => {
    // two files hold the name a, and one gets a new name
    const before = { "a.test.ts": `test("a", run);\n`, "b.test.ts": `test("a", run);\n` };
    assert.deepEqual(listRestoredPaths(before, { "a.test.ts": `test("a", run);\n`, "b.test.ts": `test("a of b", run);\n` }), []);
});

// Obsolete: no file is put back now, so a file that took tests is not listed.
// test("test_a_loss_also_removes_the_new_file_that_took_tests_from_the_restored_file", () => {
//     // one test moves, one test goes away
//     const before = { "a.test.ts": `test("a", run);\ntest("b", run);\n` };
//     assert.deepEqual(listRestoredPaths(before, { "a.test.ts": "", "aPart2.test.ts": `test("b", run);\n` }), ["a.test.ts", "aPart2.test.ts"]);
// });

test("test_a_deleted_test_file_is_restored", () => {
    // the whole file is gone
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\n` }, {}), ["a.test.ts"]);
});

// Obsolete: a test that moves into an old test file is a move now.
// test("test_a_deleted_test_does_not_hide_behind_a_new_test_of_an_old_file", () => {
//     // a loses the test a, and the old file b gets a test with the same name
//     const before = { "a.test.ts": `test("a", run);\ntest("x", run);\n`, "b.test.ts": `test("y", run);\n` };
//     const after = { "a.test.ts": `test("x", run);\n`, "b.test.ts": `test("y", run);\ntest("a", run);\n` };
//     assert.deepEqual(listRestoredPaths(before, after), ["a.test.ts", "b.test.ts"]);
// });

// Obsolete: no file is put back now, so no rejected text is saved.
// test("test_the_rejected_text_of_a_submodule_file_keeps_its_folder", () => {
//     // the save path holds the submodule folder
//     const { repo, testPath } = createSubmoduleGuardRepo();
//     const { savedPath } = writeRejectedText(repo, testPath, `// test("a", run);\n`);
//     assert.ok(savedPath.includes("/rejected/sub/a.test.ts."), savedPath);
// });
