#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import type { FileDebt } from "./debtCompute.ts";
import { blockReason } from "./debtComputeBlockReason.ts";
import { getDebtLimits } from "./debtRatchetTestHelpers.ts";
import { findReasonEntryOfFlaggedHtmlAndTsFiles } from "./debtComputeBlockReasonTestHelpers.ts";

test("blockReason lists the files that have no test file", () => {
    // Steps: one file has no test file, another file has style debt.
    const lonelyFile: FileDebt = { file: "/x/lonely.ts", current: 1, lines: [], reformatted: false, lineCount: 10, missingTest: true };
    const messyFile: FileDebt = { file: "/x/messy.ts", current: 10, lines: [3, 4], reformatted: false, lineCount: 10, missingTest: false };
    // The block reason must name the file with no test file.
    const reason = blockReason([lonelyFile, messyFile], 11, undefined, [], getDebtLimits());
    assert.match(reason ?? "", /lonely\.ts/);
    // A file with no flagged lines gets no "lines ... show:" line.
    assert.doesNotMatch(reason ?? "", /lonely\.ts: lines/);
});

test("blockReason requires the total to drop by fixBatchSize, never below debtTarget", () => {
    const limits = { ...getDebtLimits(), debtTarget: 0, fixBatchSize: 5 };
    const messyFile: FileDebt = { file: "/x/messy.ts", current: 12, lines: [3], reformatted: false, lineCount: 10, missingTest: false };
    const reasonFromTwelve = blockReason([messyFile], 12, undefined, [], limits);
    assert.match(reasonFromTwelve ?? "", /Style debt is 12 and must drop to 7 or fewer/);
    const bigBatchLimits = { ...getDebtLimits(), debtTarget: 0, fixBatchSize: 15 };
    const reasonFromBigBatch = blockReason([messyFile], 12, undefined, [], bigBatchLimits);
    assert.match(reasonFromBigBatch ?? "", /Style debt is 12 and must drop to 0 or fewer/);
});

test("blockReason does not block when no single file has 10 flagged items", () => {
    const fileA: FileDebt = { file: "/x/a.ts", current: 9, lines: [1], reformatted: false, lineCount: 10, missingTest: false };
    const fileB: FileDebt = { file: "/x/b.ts", current: 9, lines: [2], reformatted: false, lineCount: 10, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 0, fixBatchSize: 10 };
    assert.equal(blockReason([fileA, fileB], 18, undefined, [], limits), undefined);
});

test("blockReason blocks when one file has 10 flagged items", () => {
    const bigFile: FileDebt = { file: "/x/big.ts", current: 10, lines: [1], reformatted: false, lineCount: 10, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 0, fixBatchSize: 10 };
    assert.match(blockReason([bigFile], 10, undefined, [], limits) ?? "", /Style debt is 10/);
});

test("blockReason names the eslint config on the flagged-lines entry of an .html debt", () => {
    // Steps: two files have a flagged line and enough debt to block. Find the line with the file name.
    const htmlEntry = findReasonEntryOfFlaggedHtmlAndTsFiles("/x/page.html:");
    assert.notEqual(htmlEntry, "");
    assert.ok(htmlEntry.includes(resolve(import.meta.dirname, "eslint.config.js")));
});

test("blockReason does not name the eslint config on the flagged-lines entry of a .ts debt", () => {
    const tsEntry = findReasonEntryOfFlaggedHtmlAndTsFiles("/x/long.ts:");
    assert.notEqual(tsEntry, "");
    assert.ok(!tsEntry.includes(resolve(import.meta.dirname, "eslint.config.js")));
});

test("blockReason does not block a file over the line limit that has 9 flagged items", () => {
    const longFile: FileDebt = { file: "/x/long.ts", current: 9, lines: [1], reformatted: false, lineCount: 151, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 100 };
    assert.equal(blockReason([longFile], 9, undefined, [], limits), undefined);
});

test("blockReason blocks a file over the line limit that has 10 flagged items", () => {
    const longFile: FileDebt = { file: "/x/long.ts", current: 10, lines: [1], reformatted: false, lineCount: 151, missingTest: false };
    const limits = { ...getDebtLimits(), debtTarget: 100 };
    assert.match(blockReason([longFile], 10, undefined, [], limits) ?? "", /exceed the hard limit of 150 lines: \/x\/long\.ts \(151 lines\)/);
});
