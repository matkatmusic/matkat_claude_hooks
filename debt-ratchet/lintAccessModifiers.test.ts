import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";

function getRuleId(): string {
    return "@typescript-eslint/explicit-member-accessibility";
}

function test_assert_class_member_without_modifier_is_flagged(): void {
    // Scenario: a class method with no access modifier gets one message.
    const messages = scanSourceText("subject.ts", "export class Box {\n  getSize() {\n    return 1;\n  }\n}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 1);
}

function test_assert_class_member_with_modifier_is_not_flagged(): void {
    // Scenario: a class method with 'public' gets no message.
    const messages = scanSourceText("subject.ts", "export class Box {\n  public getSize() {\n    return 1;\n  }\n}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
}

test("test_class_member_without_modifier_is_flagged", test_assert_class_member_without_modifier_is_flagged);

test("test_class_member_with_modifier_is_not_flagged", test_assert_class_member_with_modifier_is_not_flagged);
