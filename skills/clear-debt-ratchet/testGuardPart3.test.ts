#!/usr/bin/env bun
// A test that is split into more tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listRestoredPaths } from "./testGuardTestHelpers.ts";

test("test_a_test_that_the_split_program_moves_to_a_new_spec_file_is_kept", () => {
    // the new file has the name pattern of the old one
    const before = { "a.spec.ts": `test("a", run);\ntest("b", run);\n` };
    const after = { "a.spec.ts": `test("a", run);\n`, "aPart2.spec.ts": `test("b", run);\n` };
    assert.deepEqual(listRestoredPaths(before, after), []);
});

test("test_one_test_that_becomes_two_is_kept", () => {
    // the job splits one test
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\n` }, { "a.test.ts": `test("a1", run);\ntest("a2", run);\n` }), []);
});

test("test_one_test_that_becomes_three_is_kept", () => {
    // more halves are also a split
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\n` }, { "a.test.ts": `test("a1", run);\ntest("a2", run);\ntest("a3", run);\n` }), []);
});

test("test_two_lost_tests_with_four_new_tests_are_kept", () => {
    // two new tests for each lost name
    const after = { "a.test.ts": `test("a1", run);\ntest("a2", run);\ntest("b1", run);\ntest("b2", run);\n` };
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\ntest("b", run);\n` }, after), []);
});

test("test_two_lost_tests_with_two_new_tests_restore_the_file", () => {
    // one new test for each lost name is a new name, not a split
    const before = { "a.test.ts": `test("a", run);\ntest("b", run);\n` };
    assert.deepEqual(listRestoredPaths(before, { "a.test.ts": `test("c", run);\ntest("d", run);\n` }), ["a.test.ts"]);
});

test("test_a_commented_out_test_is_never_a_split", () => {
    // the old test is a comment now, next to two new tests
    const after = { "a.test.ts": `// test("a", run);\ntest("a1", run);\ntest("a2", run);\n` };
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\n` }, after), ["a.test.ts"]);
});

test("test_a_split_into_skipped_tests_restores_the_file", () => {
    // no new test runs
    const after = { "a.test.ts": `test.skip("a1", run);\ntest.todo("a2", run);\n` };
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\n` }, after), ["a.test.ts"]);
});

test("test_a_split_with_one_new_skipped_test_restores_the_file", () => {
    // two halves run, and one part is turned off
    const after = { "a.test.ts": `test("a1", run);\ntest("a2", run);\ntest("a3", { skip: true }, run);\n` };
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\n` }, after), ["a.test.ts"]);
});

test("test_a_split_with_one_new_only_test_restores_the_file", () => {
    // only turns the other tests off
    const after = { "a.test.ts": `test("a1", run);\ntest("a2", run);\ntest.only("a3", run);\n` };
    assert.deepEqual(listRestoredPaths({ "a.test.ts": `test("a", run);\n` }, after), ["a.test.ts"]);
});

test("test_the_new_tests_of_a_split_must_be_in_the_same_file", () => {
    // one half is in another old file
    const before = { "a.test.ts": `test("a", run);\n`, "b.test.ts": `test("y", run);\n` };
    const after = { "a.test.ts": `test("a1", run);\n`, "b.test.ts": `test("y", run);\ntest("a2", run);\n` };
    assert.deepEqual(listRestoredPaths(before, after), ["a.test.ts"]);
});
