#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import type { FileDebt } from "./debtCompute.ts";
import { blockReason } from "./debtComputeBlockReason.ts";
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
    const { blockReason } = await import("./debtComputeBlockReason.ts");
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
    const { blockReason } = await import("./debtComputeBlockReason.ts");
    const longFile: FileDebt = { file: "/x/long.ts", current: 9, lines: [1], reformatted: false, lineCount: 151, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 100 };
    assert.equal(blockReason([longFile], 9, undefined, [], limits), undefined);
}

async function test_blockReason_blocks_a_long_file_with_10_flagged_items(): Promise<void> {
    const { blockReason } = await import("./debtComputeBlockReason.ts");
    const longFile: FileDebt = { file: "/x/long.ts", current: 10, lines: [1], reformatted: false, lineCount: 151, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 100 };
    assert.match(blockReason([longFile], 10, undefined, [], limits) ?? "", /exceed the hard limit of 150 lines: \/x\/long\.ts \(151 lines\)/);
}

function assertBlockReasonListsFilesWithNoTestFile(): void {
    // Steps: one file has no test file, another file has style debt.
    const lonelyFile: FileDebt = { file: "/x/lonely.ts", current: 1, lines: [], reformatted: false, lineCount: 10, missingTest: true };
    const messyFile: FileDebt = { file: "/x/messy.ts", current: 10, lines: [3, 4], reformatted: false, lineCount: 10, missingTest: false };
    // The block reason must name the file with no test file.
    const reason = blockReason([lonelyFile, messyFile], 11, undefined, [], getDebtLimits());
    assert.match(reason ?? "", /lonely\.ts/);
    // A file with no flagged lines gets no "lines ... show:" line.
    assert.doesNotMatch(reason ?? "", /lonely\.ts: lines/);
}

function assertBlockReasonRequiresDropByFixBatchSize(): void {
    const limits = { ...getDebtLimits(), debtTarget: 0, fixBatchSize: 5 };
    const messyFile: FileDebt = { file: "/x/messy.ts", current: 12, lines: [3], reformatted: false, lineCount: 10, missingTest: false };
    const reasonFromTwelve = blockReason([messyFile], 12, undefined, [], limits);
    assert.match(reasonFromTwelve ?? "", /Style debt is 12 and must drop to 7 or fewer/);
    const bigBatchLimits = { ...getDebtLimits(), debtTarget: 0, fixBatchSize: 15 };
    const reasonFromBigBatch = blockReason([messyFile], 12, undefined, [], bigBatchLimits);
    assert.match(reasonFromBigBatch ?? "", /Style debt is 12 and must drop to 0 or fewer/);
}

function assertBlockReasonDoesNotBlockWithoutTenFlaggedItemsInOneFile(): void {
    const fileA: FileDebt = { file: "/x/a.ts", current: 9, lines: [1], reformatted: false, lineCount: 10, missingTest: false };
    const fileB: FileDebt = { file: "/x/b.ts", current: 9, lines: [2], reformatted: false, lineCount: 10, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 0, fixBatchSize: 10 };
    assert.equal(blockReason([fileA, fileB], 18, undefined, [], limits), undefined);
}

function assertBlockReasonBlocksWithTenFlaggedItemsInOneFile(): void {
    const bigFile: FileDebt = { file: "/x/big.ts", current: 10, lines: [1], reformatted: false, lineCount: 10, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 0, fixBatchSize: 10 };
    assert.match(blockReason([bigFile], 10, undefined, [], limits) ?? "", /Style debt is 10/);
}

function main(): void {
    test("blockReason lists the files that have no test file", assertBlockReasonListsFilesWithNoTestFile);
    test("blockReason requires the total to drop by fixBatchSize, never below debtTarget", assertBlockReasonRequiresDropByFixBatchSize);
    test("blockReason does not block when no single file has 10 flagged items", assertBlockReasonDoesNotBlockWithoutTenFlaggedItemsInOneFile);
    test("blockReason blocks when one file has 10 flagged items", assertBlockReasonBlocksWithTenFlaggedItemsInOneFile);
    test("blockReason names the eslint config on the flagged-lines entry of an .html debt and not of a .ts debt", test_blockReason_names_the_eslint_config_on_the_html_entry_and_not_the_ts_entry);
    test("blockReason does not block a file over the line limit that has 9 flagged items", test_blockReason_does_not_block_a_long_file_with_9_flagged_items);
    test("blockReason blocks a file over the line limit that has 10 flagged items", test_blockReason_blocks_a_long_file_with_10_flagged_items);
}

if (import.meta.main) {
    main();
}
