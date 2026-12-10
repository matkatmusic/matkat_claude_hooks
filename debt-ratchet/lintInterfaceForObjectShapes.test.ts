import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";

function getRuleId(): string {
    return "@typescript-eslint/consistent-type-definitions";
}

function test_assert_type_alias_of_object_shape_is_flagged(): void {
    // Scenario: an object shape written as a 'type' gets one message.
    const messages = scanSourceText("subject.ts", "export type Shape = { size: number };\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 1);
}

function test_assert_type_alias_of_union_is_not_flagged(): void {
    // Scenario: a union written as a 'type' gets no message.
    const messages = scanSourceText("subject.ts", "export type Id = string | number;\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
}

test("test_type_alias_of_object_shape_is_flagged", test_assert_type_alias_of_object_shape_is_flagged);

test("test_type_alias_of_union_is_not_flagged", test_assert_type_alias_of_union_is_not_flagged);
