import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";

test("test_single_quoted_string_is_flagged", () => {
    // Scenario: a function that returns 'one' gets one message.
    const messages = scanSourceText("subject.ts", "export function getName() {\n    return 'one';\n}\n");
    assert.equal(listMessagesWithRuleId(messages, "@stylistic/quotes").length, 1);
});

test("test_single_quotes_that_remove_an_escape_pass", () => {
    // Scenario: a single-quoted string that holds a double quote gets no message.
    const messages = scanSourceText("subject.ts", "export function getName() {\n    return 'say \"one\"';\n}\n");
    assert.equal(listMessagesWithRuleId(messages, "@stylistic/quotes").length, 0);
});

test("test_backticks_with_no_value_are_flagged", () => {
    // Scenario: a template literal with plain text gets one message.
    const messages = scanSourceText("subject.ts", "export function getName() {\n    return `one`;\n}\n");
    assert.equal(listMessagesWithRuleId(messages, "@stylistic/quotes").length, 1);
});

test("test_backticks_with_a_value_pass", () => {
    // Scenario: a template literal with one value gets no message.
    const messages = scanSourceText("subject.ts", "export function getGreeting(name: string) {\n    return `hello ${name}`;\n}\n");
    assert.equal(listMessagesWithRuleId(messages, "@stylistic/quotes").length, 0);
});
