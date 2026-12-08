import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";

function getRuleId(): string {
    return "no-var";
}

function test_assert_var_keyword_is_flagged(): void {
    // Scenario: a 'var' declaration gets one message.
    const messages = scanSourceText("subject.ts", "export function getCount() {\n  var count = 1;\n  return count;\n}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 1);
}

function test_assert_const_keyword_is_not_flagged(): void {
    // Scenario: a 'const' declaration gets no message.
    const messages = scanSourceText("subject.ts", "export function getCount() {\n  const count = 1;\n  return count;\n}\n");
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
}

test("test_var_keyword_is_flagged", test_assert_var_keyword_is_flagged);

test("test_const_keyword_is_not_flagged", test_assert_const_keyword_is_not_flagged);
