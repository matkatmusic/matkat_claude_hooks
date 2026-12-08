#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import type { FileDebt } from "./debtCompute.ts";
import { getDebtLimits } from "./debtRatchetTestHelpers.ts";

function findReasonLineStartingWith(reason: string, prefix: string): string {
    const reasonLines = reason.split("\n");
    let entry = "";
    for (let i = 0; i < reasonLines.length; i++) {
        const startsWithPrefix = reasonLines[i].startsWith(prefix);
        if (startsWithPrefix)
            entry = reasonLines[i];
    }
    return entry;
}

async function test_blockReason_names_the_eslint_config_on_the_html_entry_and_not_the_ts_entry(): Promise<void> {
    const { blockReason } = await import("./debtCompute.ts");
    // Steps: two files each have a flagged line and enough debt to block.
    const htmlFile: FileDebt = { file: "/x/page.html", current: 10, lines: [3], reformatted: false, lineCount: 10, missingTest: false };
    const tsFile: FileDebt = { file: "/x/long.ts", current: 10, lines: [4], reformatted: false, lineCount: 10, missingTest: false };
    const reason = blockReason([htmlFile, tsFile], 20, undefined, [], getDebtLimits()) ?? "";
    const eslintConfigPath = resolve(import.meta.dirname, "eslint.config.js");
    // The entry for each file is the output line that starts with the file name.
    const htmlEntry = findReasonLineStartingWith(reason, "/x/page.html:");
    const tsEntry = findReasonLineStartingWith(reason, "/x/long.ts:");
    // The .html entry holds the config path and the .ts entry does not.
    assert.notEqual(htmlEntry, "");
    assert.notEqual(tsEntry, "");
    assert.ok(htmlEntry.includes(eslintConfigPath));
    assert.ok(!tsEntry.includes(eslintConfigPath));
}

async function test_blockReason_does_not_block_a_long_file_with_9_flagged_items(): Promise<void> {
    const { blockReason } = await import("./debtCompute.ts");
    const longFile: FileDebt = { file: "/x/long.ts", current: 9, lines: [1], reformatted: false, lineCount: 151, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 100 };
    assert.equal(blockReason([longFile], 9, undefined, [], limits), undefined);
}

async function test_blockReason_blocks_a_long_file_with_10_flagged_items(): Promise<void> {
    const { blockReason } = await import("./debtCompute.ts");
    const longFile: FileDebt = { file: "/x/long.ts", current: 10, lines: [1], reformatted: false, lineCount: 151, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 100 };
    assert.match(blockReason([longFile], 10, undefined, [], limits) ?? "", /exceed the hard limit of 150 lines: \/x\/long\.ts \(151 lines\)/);
}

function main(): void {
    test("blockReason names the eslint config on the flagged-lines entry of an .html debt and not of a .ts debt", test_blockReason_names_the_eslint_config_on_the_html_entry_and_not_the_ts_entry);
    test("blockReason does not block a file over the line limit that has 9 flagged items", test_blockReason_does_not_block_a_long_file_with_9_flagged_items);
    test("blockReason blocks a file over the line limit that has 10 flagged items", test_blockReason_blocks_a_long_file_with_10_flagged_items);
}

if (import.meta.main) {
    main();
}
