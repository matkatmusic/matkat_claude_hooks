#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { FileDebt } from "./debtCompute.ts";
import { blockReason } from "./debtComputeBlockReason.ts";
import { getEslintConfig } from "./debtEslint.ts";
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

test("test_block_reason_for_python_debt_has_no_typescript_words", () => {
    const debt: FileDebt = { file: "/r/a.py", current: 10, lines: [], reformatted: false, lineCount: 10, missingTest: false };
    const reason = blockReason([debt], 10, undefined, [], getDebtLimits()) ?? "";
    assert.doesNotMatch(reason, /array calls|for\(\)/);
    assert.match(reason, /list comprehension/);
});

test("test_block_reason_for_typescript_debt_is_unchanged", () => {
    const debt: FileDebt = { file: "/r/a.ts", current: 10, lines: [], reformatted: false, lineCount: 10, missingTest: false };
    const limits = getDebtLimits();
    const requiredTotal = Math.max(10 - limits.fixBatchSize, limits.debtTarget);
    const reason = blockReason([debt], 10, undefined, [], limits);
    assert.equal(reason, `Style debt is 10 and must drop to ${requiredTotal} or fewer. Spawn a subagent to fix up to ${limits.fixBatchSize} flagged spots. Rewrite array calls as a \`for()\` loop with named booleans. Rename functions to include a verb from \`FUNCTION_VERBS\` in \`${getEslintConfig()}\`. If you already spawned a subagent that edited the flagged file, relaunch that same subagent with \`SendMessage\`. Then stop again.`);
});

test("test_block_reason_for_both_languages_has_both_sentences_once", () => {
    const debts: FileDebt[] = [];
    for (const file of ["/r/a.ts", "/r/b.ts", "/r/c.py", "/r/d.py"])
        debts.push({ file, current: 10, lines: [], reformatted: false, lineCount: 10, missingTest: false });
    const reason = blockReason(debts, 40, undefined, [], getDebtLimits()) ?? "";
    assert.equal(reason.split("array calls").length, 2);
    assert.equal(reason.split("list comprehension").length, 2);
});

test("test_block_reason_gives_python_rule_messages", () => {
    // A FileDebt for /r/a.py with 10 lines and eslintMessages with the text 'Name the result'.
    const debt: FileDebt = { file: "/r/a.py", current: 10, lines: [1], reformatted: false, lineCount: 10, missingTest: false, eslintMessages: [{ line: 1, column: 1, message: "Name the result" }] };
    const reason = blockReason([debt], 10, undefined, [], getDebtLimits()) ?? "";
    // blockReason(...) contains 'line 1: Name the result'.
    assert.match(reason, /line 1: Name the result/);
});
