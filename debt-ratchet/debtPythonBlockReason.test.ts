#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { FileDebt } from "./debtCompute.ts";
import { blockReason } from "./debtComputeBlockReason.ts";
import { getDebtLimits } from "./debtRatchetTestHelpers.ts";

test("test_block_reason_names_python_test_file_form", () => {
    // A FileDebt for /r/a.py with current 10 and missingTest true.
    const debt: FileDebt = { file: "/r/a.py", current: 10, lines: [], reformatted: false, lineCount: 10, missingTest: true };
    const reason = blockReason([debt], 10, undefined, [], getDebtLimits()) ?? "";
    // blockReason(...) with savedTotal undefined contains "test_<name>.py".
    assert.match(reason, /test_<name>\.py/);
    // The reason holds "no test file: " followed by the file path.
    assert.match(reason, /no test file: \/r\/a\.py/);
});

test("test_block_reason_for_typescript_has_no_python_line", () => {
    // The same with /r/a.ts.
    const debt: FileDebt = { file: "/r/a.ts", current: 10, lines: [], reformatted: false, lineCount: 10, missingTest: true };
    const reason = blockReason([debt], 10, undefined, [], getDebtLimits()) ?? "";
    // The reason does not contain "test_<name>.py".
    assert.doesNotMatch(reason, /test_<name>\.py/);
});

test("test_block_reason_gives_python_rule_messages", () => {
    // A FileDebt for /r/a.py with 10 lines and eslintMessages with the text 'Name the result'.
    const debt: FileDebt = { file: "/r/a.py", current: 10, lines: [1], reformatted: false, lineCount: 10, missingTest: false, eslintMessages: [{ line: 1, column: 1, message: "Name the result" }] };
    const reason = blockReason([debt], 10, undefined, [], getDebtLimits()) ?? "";
    // blockReason(...) contains 'line 1: Name the result'.
    assert.match(reason, /line 1: Name the result/);
});
