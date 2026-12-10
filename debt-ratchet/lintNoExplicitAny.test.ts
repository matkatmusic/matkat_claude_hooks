import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";

function getRuleId(): string {
    return "@typescript-eslint/no-explicit-any";
}

function test_assert_any_type_is_flagged(): void {
    // Scenario: a parameter typed 'any' gets one message.
    const messages = scanSourceText("subject.ts", "export function getValue(input: any) {\n  return input;\n}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 1);
}

function test_assert_unknown_type_is_not_flagged(): void {
    // Scenario: a parameter typed 'unknown' gets no message.
    const messages = scanSourceText("subject.ts", "export function getValue(input: unknown) {\n  return input;\n}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
}

test("test_any_type_is_flagged", test_assert_any_type_is_flagged);

test("test_unknown_type_is_not_flagged", test_assert_unknown_type_is_not_flagged);
