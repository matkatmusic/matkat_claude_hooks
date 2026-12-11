import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";

// function getRuleId(): string {
//     return "prefer-destructuring";
// }

// Rule prefer-destructuring is turned off (user order), so this test is commented out.

// weak test (2): the rule is turned off, so this test cannot fail

// function test_assert_array_index_assignment_is_not_flagged(): void {
//     // Scenario: 'const first = list[0]' gets no message, because the rule is for object properties.
//     const messages = scanSourceText("subject.ts", "export function getFirst(list: string[]) {\n  const first = list[0];\n  return first;\n}\n");
//     assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
// }

// test("test_array_index_assignment_is_not_flagged", test_assert_array_index_assignment_is_not_flagged);
