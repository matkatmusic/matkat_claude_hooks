import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";

function getRuleId(): string {
    return "@stylistic/indent";
}

function test_assert_four_space_indent_is_not_flagged(): void {
    // Scenario: a function body with a 4-space indent gets no message.
    const messages = scanSourceText("subject.ts", "export function getName() {\n    return \"name\";\n}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
}

function test_assert_two_space_indent_is_flagged(): void {
    // Scenario: a function body with a 2-space indent gets one message.
    const messages = scanSourceText("subject.ts", "export function getName() {\n  return \"name\";\n}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 1);
}

test("test_four_space_indent_is_not_flagged", test_assert_four_space_indent_is_not_flagged);

test("test_two_space_indent_is_flagged", test_assert_two_space_indent_is_flagged);
