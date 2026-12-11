import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getOnlyRecord, listSourceTests, listUnsupportedWhys } from "./sourceTestHelpers.ts";

test("test_a_method_named_test_on_another_value_is_not_listed", () => {
    // Step: a regex or an iterator is not a test form.
    const list = listSourceTests(["/a/.test('a');", "pattern.test('b');", "it.next();"]);
    assert.equal(list.tests.length, 0);
    assert.equal(list.unsupported.length, 0);
});

test("test_skip_each_and_only_forms_are_unsupported", () => {
    // Step: each form is listed one time with its own name.
    const whys = listUnsupportedWhys(["test.skip('b', () => {});", "test.each([1])('c', () => {});", "it.only('d', () => {});"]);
    assert.deepEqual(whys, ["test.skip form", "test.each form", "it.only form"]);
});

test("test_a_describe_block_is_unsupported_and_its_tests_are_listed", () => {
    // Step: the user sees the block, and the test inside can still be turned off.
    const list = listSourceTests(["describe('group', () => {", "    test('a', () => {});", "});", "describe.each([1])('g', () => {});"]);
    assert.equal(list.tests.length, 1);
    assert.deepEqual([list.unsupported[0].why, list.unsupported[1].why], ["describe block", "describe block"]);
});

test("test_a_call_that_is_the_whole_body_of_an_if_is_unsupported", () => {
    // Step: without the call, the next statement becomes the body of the if.
    const list = listSourceTests(["if (isSlow)", "    test('a', () => {});", "run();"]);
    assert.equal(list.tests.length, 0);
    assert.equal(list.unsupported[0].why, "test call is not a statement");
});

test("test_a_test_with_a_line_separator_character_is_unsupported", () => {
    // Step: the character 0x2028 ends a // comment, so the rest of the line stays code.
    const separator = String.fromCharCode(0x2028);
    const list = listSourceTests(["test('a', () => {", `    run('x${separator}y');`, "});"]);
    assert.equal(list.tests.length, 0);
    assert.equal(list.unsupported[0].why, "test holds a line separator character");
});

test("test_a_function_with_a_line_separator_character_stays", () => {
    // Step: the call can be turned off, the function cannot.
    const separator = String.fromCharCode(0x2029);
    const record = getOnlyRecord(["function checkA() {", `    run('x${separator}y');`, "}", "test('a', checkA);"]);
    assert.equal(record.functionStartLine, 0);
});

test("test_an_options_object_before_a_named_function_is_supported", () => {
    // Step: the function is the third argument, and its range is listed.
    const record = getOnlyRecord(["function checkA() {}", "test('a', { timeout: 5 }, checkA);"]);
    assert.equal(record.functionName, "checkA");
    assert.equal(record.functionStartLine, 1);
});

test("test_an_options_object_before_an_inline_function_is_supported", () => {
    // Step: the inline body gives the fingerprint.
    const record = getOnlyRecord(["test('a', { timeout: 5 }, () => run());"]);
    assert.equal(record.functionName, "");
});

test("test_a_test_with_a_lone_carriage_return_is_unsupported", () => {
    // Step: it also ends a // comment.
    const list = listSourceTests(["test('a', () => {", "    run();\r    stop();", "});"]);
    assert.equal(list.unsupported[0].why, "test holds a line separator character");
});

test("test_the_nearest_function_with_the_name_is_used", () => {
    // Step: two scopes hold a function with the same name.
    const record = getOnlyRecord(["function checkA() {}", "function main() {", "    function checkA() {}", "    test('a', checkA);", "}"]);
    assert.equal(record.functionStartLine, 3);
});
