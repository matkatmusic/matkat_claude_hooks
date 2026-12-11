#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listLiveNames } from "./testGuardTestHelpers.ts";

test("test_live_names_hold_test_and_it_calls", () => {
    // one test call and one it call
    assert.deepEqual(listLiveNames(`test("a", run);\nit("b", run);\n`), ["a", "b"]);
});

test("test_a_regex_test_call_is_not_a_test", () => {
    // a call of the test method of a regex
    assert.deepEqual(listLiveNames("tagStart.test(bodyStart);\n"), []);
});

test("test_a_subtest_with_a_template_title_keeps_the_template_text", () => {
    // a subtest of a test context
    assert.deepEqual(listLiveNames("await t.test(`${name}: x`, run);\n"), ["${name}: x"]);
});

test("test_describe_names_start_the_test_name", () => {
    // one test in two describe blocks
    assert.deepEqual(listLiveNames(`describe("a", () => { describe("b", () => { test("c", run); }); });\n`), ["a b c"]);
});

test("test_a_test_in_a_skipped_describe_block_is_not_live", () => {
    // the whole block is off
    assert.deepEqual(listLiveNames(`describe.skip("a", () => { test("c", run); });\n`), []);
});

test("test_skip_only_and_todo_forms_are_not_live", () => {
    // each form turns a test off
    assert.deepEqual(listLiveNames(`test.skip("a", run);\ntest.only("b", run);\ntest.todo("c", run);\n`), []);
});

test("test_a_skip_option_turns_the_test_off", () => {
    // the options object holds skip
    assert.deepEqual(listLiveNames(`test("a", { skip: true }, run);\ntest("b", { timeout: 5 }, run);\n`), ["b"]);
});
