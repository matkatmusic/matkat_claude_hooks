import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatLineRanges, getOnlyRecord, listSourceTests, listUnsupportedWhys } from "./sourceTestHelpers.ts";

test("test_a_top_level_call_gives_one_record", () => {
    // Step: a named function and the call that passes it give both line ranges.
    const record = getOnlyRecord(["function checkA() {", "}", "test('a', checkA);"]);
    assert.equal(record.title, "a");
    assert.equal(record.functionName, "checkA");
    assert.equal(formatLineRanges(record), "3-3 1-2");
});

test("test_a_call_inside_a_function_is_found", () => {
    // Step: an indented call in a register function counts.
    const record = getOnlyRecord(["function checkA() {}", "function main() {", "    test('a', checkA);", "}"]);
    assert.equal(formatLineRanges(record), "3-3 1-1");
});

test("test_an_awaited_call_gives_the_range_of_the_statement", () => {
    // Step: await in front of test stays inside the range.
    const record = getOnlyRecord(["import 'node:test';", "await", "test('a', () => {});"]);
    assert.equal(formatLineRanges(record), "2-3 0-0");
});

test("test_a_bind_call_is_unsupported", () => {
    // Step: a bound function is not a function name.
    const whys = listUnsupportedWhys(["function checkA() {}", "test('a', checkA.bind(null));"]);
    assert.deepEqual(whys, ["second argument is not a function name"]);
});

test("test_a_template_title_is_unsupported", () => {
    // Step: a title in back quotes is not a plain string.
    const whys = listUnsupportedWhys(["test(`a ${1}`, () => {});"]);
    assert.deepEqual(whys, ["title is not a plain string"]);
});

test("test_an_imported_function_is_unsupported", () => {
    // Step: the function lives in another file.
    const whys = listUnsupportedWhys(["import { checkA } from './b.ts';", "test('a', checkA);"]);
    assert.deepEqual(whys, ["function is not in this file"]);
});

test("test_the_same_title_two_times_is_unsupported", () => {
    // Step: both calls leave the test list.
    const list = listSourceTests(["test('a', () => {});", "test('a', () => {});"]);
    assert.equal(list.tests.length, 0);
    assert.equal(list.unsupported.length, 2);
});

test("test_a_call_that_shares_its_line_is_unsupported", () => {
    // Step: commenting out the line also removes the other code.
    const whys = listUnsupportedWhys(["function main() { test('a', () => {}); }"]);
    assert.deepEqual(whys, ["test call shares a line with other code"]);
});

test("test_a_call_whose_value_is_used_is_unsupported", () => {
    // Step: commenting out the call breaks the code that uses its value.
    const whys = listUnsupportedWhys(["const run = test('a', () => {});"]);
    assert.deepEqual(whys, ["test call is not a statement"]);
});
