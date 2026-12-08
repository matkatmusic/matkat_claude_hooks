import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";

function getRuleId(): string {
    return "check-file/filename-naming-convention";
}

function getSourceText(): string {
    return "export function getName() {\n  return 'a';\n}\n";
}

function test_assert_kebab_case_ts_file_name_is_flagged(): void {
    // Scenario: a .ts file named in kebab-case gets one message.
    const messages = scanSourceText("debt-report.ts", getSourceText());
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 1);
}

function test_assert_kebab_case_test_file_name_is_flagged(): void {
    // Scenario: a .test.ts file named in kebab-case gets one message.
    const messages = scanSourceText("debt-report.test.ts", getSourceText());
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 1);
}

function test_assert_camel_case_ts_file_name_is_not_flagged(): void {
    // Scenario: a .ts file named in camelCase gets no message.
    const messages = scanSourceText("debtReport.ts", getSourceText());
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
}

function test_assert_camel_case_test_file_name_is_not_flagged(): void {
    // Scenario: a .test.ts file named in camelCase gets no message.
    const messages = scanSourceText("debtReport.test.ts", getSourceText());
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
}

function test_assert_config_file_name_with_middle_extension_is_not_flagged(): void {
    // Scenario: a tool config name such as vite.config.ts gets no message.
    const messages = scanSourceText("vite.config.ts", getSourceText());
    assert.equal(listMessagesWithRuleId(messages, getRuleId()).length, 0);
}

test("test_kebab_case_ts_file_name_is_flagged", test_assert_kebab_case_ts_file_name_is_flagged);

test("test_kebab_case_test_file_name_is_flagged", test_assert_kebab_case_test_file_name_is_flagged);

test("test_camel_case_ts_file_name_is_not_flagged", test_assert_camel_case_ts_file_name_is_not_flagged);

test("test_camel_case_test_file_name_is_not_flagged", test_assert_camel_case_test_file_name_is_not_flagged);

test("test_config_file_name_with_middle_extension_is_not_flagged", test_assert_config_file_name_with_middle_extension_is_not_flagged);
