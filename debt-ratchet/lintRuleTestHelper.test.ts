import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId, listMessagesWithText, type LintMessage } from "./lintRuleTestHelper.ts";

// function buildMessages(): LintMessage[] {
//     return [
//         { ruleId: "no-var", line: 1, message: "Unexpected var" },
//         { ruleId: "prefer-const", line: 2, message: "Use const" },
//         { ruleId: "no-var", line: 3, message: "Unexpected var again" },
//         { ruleId: null, line: 4, message: "Parsing problem" },
//     ];
// }

// function listLines(messages: LintMessage[]): number[] {
//     const lines: number[] = [];
//     for (const message of messages)
//         lines.push(message.line);
//     return lines;
// }

// function test_assert_scan_returns_message_for_var_declaration(): void {
//     // Scenario: a source text with a 'var' declaration returns one message with ruleId "no-var".
//     const messages = scanSourceText("subject.ts", "export function getCount() {\n  var count = 1;\n  return count;\n}\n");
//     assert.equal(listMessagesWithRuleId(messages, "no-var").length, 1);
// }

// function test_assert_scan_reports_line_of_the_problem(): void {
//     // Scenario: the 'var' declaration is on line 2, so the "no-var" message has line 2.
//     const messages = scanSourceText("subject.ts", "export function getCount() {\n  var count = 1;\n  return count;\n}\n");
//     assert.deepEqual(listLines(listMessagesWithRuleId(messages, "no-var")), [2]);
// }

// function test_assert_scan_returns_no_message_for_empty_text(): void {
//     // Scenario: an empty source text has nothing to flag, so the list is empty.
//     const messages = scanSourceText("subject.ts", "");
//     assert.deepEqual(messages, []);
// }

// function test_assert_scan_creates_missing_folders_for_nested_path(): void {
//     // Scenario: a path with folders that do not exist yet still scans without an error.
//     const messages = scanSourceText("a/b/c/subject.ts", "export function getCount() {\n  var count = 1;\n  return count;\n}\n");
//     assert.equal(listMessagesWithRuleId(messages, "no-var").length, 1);
// }

// function test_assert_rule_id_filter_keeps_only_matching_messages(): void {
//     // Scenario: two of the four messages have ruleId "no-var", so the filter returns two.
//     const matching = listMessagesWithRuleId(buildMessages(), "no-var");
//     assert.equal(matching.length, 2);
// }

// function test_assert_rule_id_filter_keeps_message_order(): void {
//     // Scenario: the matching messages come back in their original order.
//     const matching = listMessagesWithRuleId(buildMessages(), "no-var");
//     assert.deepEqual(listLines(matching), [1, 3]);
// }

// function test_assert_rule_id_filter_returns_empty_for_unknown_rule(): void {
//     // Scenario: no message has this ruleId, so the list is empty.
//     const matching = listMessagesWithRuleId(buildMessages(), "no-such-rule");
//     assert.deepEqual(matching, []);
// }

// function test_assert_rule_id_filter_returns_empty_for_empty_input(): void {
//     // Scenario: an empty message list gives an empty result.
//     const matching = listMessagesWithRuleId([], "no-var");
//     assert.deepEqual(matching, []);
// }

// function test_assert_rule_id_filter_ignores_message_with_null_rule_id(): void {
//     // Scenario: a message with a null ruleId does not match any rule name.
//     const matching = listMessagesWithRuleId(buildMessages(), "null");
//     assert.deepEqual(matching, []);
// }

// function test_assert_text_filter_keeps_messages_that_contain_text(): void {
//     // Scenario: two messages contain "Unexpected var", so the filter returns two.
//     const matching = listMessagesWithText(buildMessages(), "Unexpected var");
//     assert.equal(matching.length, 2);
// }

// function test_assert_text_filter_matches_part_of_a_message(): void {
//     // Scenario: text that is only part of one message still matches that message.
//     const matching = listMessagesWithText(buildMessages(), "Parsing");
//     assert.deepEqual(listLines(matching), [4]);
// }

// function test_assert_text_filter_returns_empty_when_no_message_contains_text(): void {
//     // Scenario: no message contains the text, so the list is empty.
//     const matching = listMessagesWithText(buildMessages(), "not in any message");
//     assert.deepEqual(matching, []);
// }

// function test_assert_text_filter_returns_empty_for_empty_input(): void {
//     // Scenario: an empty message list gives an empty result.
//     const matching = listMessagesWithText([], "Unexpected var");
//     assert.deepEqual(matching, []);
// }

// function test_assert_text_filter_is_case_sensitive(): void {
//     // Scenario: "unexpected var" with a small u does not match "Unexpected var".
//     const matching = listMessagesWithText(buildMessages(), "unexpected var");
//     assert.deepEqual(matching, []);
// }

// test("test_scan_returns_message_for_var_declaration", test_assert_scan_returns_message_for_var_declaration);

// test("test_scan_reports_line_of_the_problem", test_assert_scan_reports_line_of_the_problem);

// test("test_scan_returns_no_message_for_empty_text", test_assert_scan_returns_no_message_for_empty_text);

// test("test_scan_creates_missing_folders_for_nested_path", test_assert_scan_creates_missing_folders_for_nested_path);

// test("test_rule_id_filter_keeps_only_matching_messages", test_assert_rule_id_filter_keeps_only_matching_messages);

// test("test_rule_id_filter_keeps_message_order", test_assert_rule_id_filter_keeps_message_order);

// test("test_rule_id_filter_returns_empty_for_unknown_rule", test_assert_rule_id_filter_returns_empty_for_unknown_rule);

// test("test_rule_id_filter_returns_empty_for_empty_input", test_assert_rule_id_filter_returns_empty_for_empty_input);

// test("test_rule_id_filter_ignores_message_with_null_rule_id", test_assert_rule_id_filter_ignores_message_with_null_rule_id);

// test("test_text_filter_keeps_messages_that_contain_text", test_assert_text_filter_keeps_messages_that_contain_text);

// test("test_text_filter_matches_part_of_a_message", test_assert_text_filter_matches_part_of_a_message);

// test("test_text_filter_returns_empty_when_no_message_contains_text", test_assert_text_filter_returns_empty_when_no_message_contains_text);

// test("test_text_filter_returns_empty_for_empty_input", test_assert_text_filter_returns_empty_for_empty_input);

// test("test_text_filter_is_case_sensitive", test_assert_text_filter_is_case_sensitive);
