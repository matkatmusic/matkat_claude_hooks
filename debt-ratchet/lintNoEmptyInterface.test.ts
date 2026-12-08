import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";

function getRuleId(): string {
    return "@typescript-eslint/no-empty-object-type";
}

function test_assert_empty_interface_is_flagged(): void {
    // Scenario: an interface with no members gets one message.
    const messages = scanSourceText("subject.ts", "export interface Empty {}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 1);
}

function test_assert_interface_with_member_is_not_flagged(): void {
    // Scenario: an interface with one member gets no message.
    const messages = scanSourceText("subject.ts", "export interface Shape {\n  size: number;\n}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
}

test("test_empty_interface_is_flagged", test_assert_empty_interface_is_flagged);

test("test_interface_with_member_is_not_flagged", test_assert_interface_with_member_is_not_flagged);
