import { test } from "node:test";
import { strict as assert } from "node:assert";
import { scanSourceText, listMessagesWithText } from "./lintRuleTestHelper.ts";

test("test_imports_and_inline_test_calls_are_not_flagged", () => {
    // an arrow function, a function expression, and an options object before the function
    const source = "import { test } from 'node:test';\ntest('a', () => {});\ntest('b', function () {});\ntest('c', {}, () => {});\n";
    const messages = scanSourceText("subject.test.ts", source);
    assert.equal(listMessagesWithText(messages, "A test file holds only").length, 0);
    assert.equal(listMessagesWithText(messages, "Pass a named function").length, 0);
});

test("test_named_function_passed_to_test_is_flagged", () => {
    const messages = scanSourceText("subject.test.ts", "import { check } from './checks.ts';\ntest('a', check);\n");
    assert.equal(listMessagesWithText(messages, "Write the test body inside").length, 1);
    assert.equal(listMessagesWithText(messages, "helper file").length, 0);
});

test("test_top_level_function_in_a_test_file_is_flagged", () => {
    const messages = scanSourceText("subject.test.ts", "function getSize(): number {\n    return 1;\n}\n");
    assert.equal(listMessagesWithText(messages, "A test file holds only").length, 1);
    // code of one test goes inside the test call, only shared code goes to a helper file
    assert.equal(listMessagesWithText(messages, "inside that test(...) call").length, 1);
    assert.equal(listMessagesWithText(messages, "two or more tests share").length, 1);
});

test("test_describe_call_in_a_test_file_is_flagged", () => {
    const messages = scanSourceText("subject.test.ts", "describe('a', () => {});\n");
    assert.equal(listMessagesWithText(messages, "A test file holds only").length, 1);
});

test("test_test_call_inside_main_is_flagged", () => {
    const messages = scanSourceText("subject.test.ts", "function main(): void {\n    test('a', () => {});\n}\n");
    assert.equal(listMessagesWithText(messages, "A test file holds only").length, 1);
});

test("test_main_guard_block_in_a_test_file_is_flagged", () => {
    const messages = scanSourceText("subject.test.ts", "if (import.meta.main) {\n    main();\n}\n");
    assert.equal(listMessagesWithText(messages, "A test file holds only").length, 1);
});

test("test_shebang_test_file_needs_no_main", () => {
    const messages = scanSourceText("subject.test.ts", "#!/usr/bin/env bun\ntest('a', () => {});\n");
    assert.equal(listMessagesWithText(messages, "needs a main() function").length, 0);
});

test("test_inline_function_inside_a_test_body_is_still_flagged", () => {
    const messages = scanSourceText("subject.test.ts", "test('a', () => {\n    assert.throws(() => load());\n});\n");
    assert.equal(listMessagesWithText(messages, "Pass a named function").length, 1);
});

test("test_inline_function_in_a_product_file_is_still_flagged", () => {
    const messages = scanSourceText("subject.ts", "export function run(items: number[]): number[] {\n    return items.map((item) => item);\n}\n");
    assert.equal(listMessagesWithText(messages, "Pass a named function").length, 1);
});
