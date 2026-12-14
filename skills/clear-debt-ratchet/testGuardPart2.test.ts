#!/usr/bin/env bun
// A test that moves into an old test file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listRestoredPaths, moveEndFiles, moveStartFiles } from "./testGuardTestHelpers.ts";

test("test_a_test_moved_to_an_old_file_is_kept", () => {
    // a loses the test a, and the old file b gets it
    assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("y", run);\ntest("a", run);\n`)), []);
});

test("test_a_test_commented_out_in_the_old_file_it_moved_to_restores_the_file_that_lost_it", () => {
    // the test does not run in b, and the comment in b does no harm
    assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("y", run);\n// test("a", run);\n`)), ["a.test.ts"]);
});

// No file is put back now: only the file that lost a test is listed, not the file that took it.
// test("test_a_test_moved_to_an_old_file_with_skip_restores_both_files", () => {
test("test_a_test_moved_to_an_old_file_with_skip_is_a_loss", () => {
    // b took the test and turned it off
    // assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("y", run);\ntest.skip("a", run);\n`)), ["a.test.ts", "b.test.ts"]);
    assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("y", run);\ntest.skip("a", run);\n`)), ["a.test.ts"]);
});

// test("test_a_test_moved_to_an_old_file_with_only_restores_both_files", () => {
test("test_a_test_moved_to_an_old_file_with_only_is_a_loss", () => {
    // only in b also turns off the other tests of b
    // assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("y", run);\ntest.only("a", run);\n`)), ["a.test.ts", "b.test.ts"]);
    assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("y", run);\ntest.only("a", run);\n`)), ["a.test.ts"]);
});

// test("test_a_test_moved_to_an_old_file_with_todo_restores_both_files", () => {
test("test_a_test_moved_to_an_old_file_with_todo_is_a_loss", () => {
    // b took the test and turned it off
    // assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("y", run);\ntest.todo("a", run);\n`)), ["a.test.ts", "b.test.ts"]);
    assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("y", run);\ntest.todo("a", run);\n`)), ["a.test.ts"]);
});

test("test_an_unrelated_new_skipped_test_does_not_restore_its_file", () => {
    // a loses the test a, and b gets a skipped test with another name
    assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("y", run);\ntest.skip("new", run);\n`)), ["a.test.ts"]);
});

test("test_a_lost_test_is_not_a_move_when_the_other_file_held_the_name_before", () => {
    // b held the name a, so its second one is no move
    const before = { "a.test.ts": `test("a", run);\ntest("x", run);\n`, "b.test.ts": `test("a", run);\n` };
    const after = { "a.test.ts": `test("x", run);\n`, "b.test.ts": `test("a", run);\ntest("a", run);\n` };
    // assert.deepEqual(listRestoredPaths(before, after), ["a.test.ts", "b.test.ts"]);
    assert.deepEqual(listRestoredPaths(before, after), ["a.test.ts"]);
});

test("test_a_moved_test_that_loses_its_describe_name_restores_the_file", () => {
    // the test has another full name in b
    const before = { "a.test.ts": `describe("live set", () => { test("a", run); });\n`, "b.test.ts": `test("y", run);\n` };
    assert.deepEqual(listRestoredPaths(before, moveEndFiles(`test("y", run);\ntest("a", run);\n`)), ["a.test.ts"]);
});

test("test_two_tests_moved_to_two_old_files_are_kept", () => {
    // each old file takes one test
    const before = { "a.test.ts": `test("a", run);\ntest("z", run);\n`, "b.test.ts": `test("y", run);\n`, "c.test.ts": `test("w", run);\n` };
    const after = { "a.test.ts": "", "b.test.ts": `test("y", run);\ntest("a", run);\n`, "c.test.ts": `test("w", run);\ntest("z", run);\n` };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_a_file_with_no_test_left_after_a_move_is_kept", () => {
    // the only test of a is in b now
    const before = { "a.test.ts": `test("a", run);\n`, "b.test.ts": `test("y", run);\n` };
    assert.deepEqual(listRestoredPaths(before, { "a.test.ts": "", "b.test.ts": `test("y", run);\ntest("a", run);\n` }), []);
});

// test("test_a_restored_file_that_took_a_test_also_restores_the_file_that_gave_it", () => {
test("test_a_file_that_takes_a_test_and_loses_one_is_the_only_loss", () => {
    // b takes a and loses y, and the test a only moved
    // assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("a", run);\n`)), ["a.test.ts", "b.test.ts"]);
    assert.deepEqual(listRestoredPaths(moveStartFiles(), moveEndFiles(`test("a", run);\n`)), ["b.test.ts"]);
});

test("test_a_commented_out_test_that_stands_in_for_a_lost_one_restores_both_files", () => {
    // b held the name as a comment, so turning it on is not a move
    const before = { "a.test.ts": `test("a", run);\ntest("x", run);\n`, "b.test.ts": `// test("a", run);\ntest("y", run);\n` };
    assert.deepEqual(listRestoredPaths(before, moveEndFiles(`test("a", run);\ntest("y", run);\n`)), ["a.test.ts", "b.test.ts"]);
});

// test("test_a_skipped_test_that_stands_in_for_a_lost_one_restores_both_files", () => {
test("test_a_skipped_test_that_stands_in_for_a_lost_one_is_a_loss", () => {
    // b held the name as a skipped test, so turning it on is not a move
    const before = { "a.test.ts": `test("a", run);\ntest("x", run);\n`, "b.test.ts": `test.skip("a", run);\ntest("y", run);\n` };
    // assert.deepEqual(listRestoredPaths(before, moveEndFiles(`test("a", run);\ntest("y", run);\n`)), ["a.test.ts", "b.test.ts"]);
    assert.deepEqual(listRestoredPaths(before, moveEndFiles(`test("a", run);\ntest("y", run);\n`)), ["a.test.ts"]);
});
