// Cuts a long test file between two tests.
import { existsSync } from "node:fs";
import ts from "typescript";
import { countFileLines } from "../../debt-ratchet/debtCompute.ts";
import { findFreePartPath } from "./findFreePartPath.ts";
import { findCommentStart } from "./findSplitLine.ts";
import { getTestFileOf, moveTestBlocks, readSource } from "./moveTests.ts";
import type { SplitReport } from "./splitLongFiles.ts";
import { isSetupNeeded, isTestBlock } from "./testBlocks.ts";

export interface TestSplitReport {
    newFiles: string[];
    splitFiles: string[];
    longFiles: string[];
}

// The lines of a test, its comments and the blank line above it.
function countBlockLines(source: ts.SourceFile, block: ts.Statement): number {
    return source.text.slice(findCommentStart(source, block), block.end).split("\n").length + 1;
}

function listTestBlocks(source: ts.SourceFile): ts.Statement[] {
    const tests: ts.Statement[] = [];
    for (const statement of source.statements) {
        const isTest = isTestBlock(statement);
        if (isTest)
            tests.push(statement);
    }
    return tests;
}

// Picks tests from the end until the rest fits. The first test stays, so no file gets empty.
function listOverflowTests(source: ts.SourceFile, overflow: number): ts.Statement[] {
    const tests = listTestBlocks(source);
    const moves: ts.Statement[] = [];
    let linesLeft = overflow;
    for (let i = tests.length - 1; i > 0 && linesLeft > 0; --i) {
        const isBound = isSetupNeeded(source, [tests[i]]);
        if (isBound)
            continue;
        moves.unshift(tests[i]);
        linesLeft -= countBlockLines(source, tests[i]);
    }
    return moves;
}

// Gives the path of the new test file, or undefined when no test can move.
function splitTestFile(repoRoot: string, testFile: string, overflow: number): string | undefined {
    const isTypeScript = testFile.endsWith(".ts");
    if (!isTypeScript)
        return undefined;
    const moves = listOverflowTests(readSource(testFile), overflow);
    if (moves.length === 0)
        return undefined;
    const newTestFile = findFreePartPath(testFile);
    const isMoved = moveTestBlocks(repoRoot, moves, testFile, newTestFile);
    return isMoved ? newTestFile : undefined;
}

// Cuts one file one time. A cut file and its new file go back to the queue.
function addTestSplit(report: TestSplitReport, queue: string[], repoRoot: string, maxFileLines: number): void {
    const testFile = queue.shift()!;
    const overflow = countFileLines(testFile) - maxFileLines;
    if (overflow <= 0)
        return;
    const newTestFile = splitTestFile(repoRoot, testFile, overflow);
    if (newTestFile === undefined) {
        report.longFiles.push(testFile);
        return;
    }
    report.newFiles.push(newTestFile);
    report.splitFiles.push(testFile);
    queue.push(testFile, newTestFile);
}

export function splitLongTestFiles(repoRoot: string, testFiles: string[], maxFileLines: number): TestSplitReport {
    const report: TestSplitReport = { newFiles: [], splitFiles: [], longFiles: [] };
    const queue = [...testFiles];
    while (queue.length > 0)
        addTestSplit(report, queue, repoRoot, maxFileLines);
    return report;
}

function listTestFiles(repoRoot: string, filePaths: string[]): string[] {
    const testFiles = new Set<string>();
    for (const filePath of filePaths) {
        const isTestFile = /\.(test|spec)\.ts$/.test(filePath);
        const testFile = isTestFile ? filePath : getTestFileOf(repoRoot, filePath);
        if (testFile === undefined)
            continue;
        // a test move can remove a test file of the lap
        const isOnDisk = existsSync(testFile);
        if (isOnDisk)
            testFiles.add(testFile);
    }
    return [...testFiles];
}

// A removed test file, or one that the split made short, needs no helper.
function listLeftFiles(report: SplitReport, split: TestSplitReport, maxFileLines: number): string[] {
    // two helpers must not get the same file
    const leftFiles = new Set<string>();
    for (const filePath of report.leftFiles) {
        const isOnDisk = existsSync(filePath);
        if (!isOnDisk)
            continue;
        const isFixed = split.splitFiles.includes(filePath) && countFileLines(filePath) <= maxFileLines;
        if (!isFixed)
            leftFiles.add(filePath);
    }
    for (const filePath of split.longFiles)
        leftFiles.add(filePath);
    return [...leftFiles];
}

// Cuts the test files of the given files, and puts the result in the report of the split.
export function addTestSplits(repoRoot: string, report: SplitReport, filePaths: string[], maxFileLines: number): SplitReport {
    const split = splitLongTestFiles(repoRoot, listTestFiles(repoRoot, filePaths), maxFileLines);
    return { newFiles: [...report.newFiles, ...split.newFiles], leftFiles: listLeftFiles(report, split, maxFileLines) };
}
