// Turns the prune verdicts into line ranges, so no agent counts lines.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { listTestsInFile, type TestRecord } from "./listTests.ts";
import { type BadRecord, type TestName, type VerdictRead, type VerdictRecord } from "./readVerdicts.ts";
import { readVerdicts } from "./readVerdictsPart2.ts";

export interface LineRange {
    start: number;
    end: number;
    textStart: string;
}

export interface PruneRecord extends VerdictRecord {
    lines: LineRange[];
}

function formatTestKey(file: string, title: string): string {
    return JSON.stringify([file, title]);
}

function listPruneVerdicts(verdicts: VerdictRecord[]): Map<string, VerdictRecord> {
    const prunes = new Map<string, VerdictRecord>();
    for (const verdict of verdicts) {
        if (verdict.verdict === "prune")
            prunes.set(formatTestKey(verdict.file, verdict.testname), verdict);
    }
    return prunes;
}

function findTestRecord(tests: TestRecord[], verdict: VerdictRecord): TestRecord {
    for (const test of tests) {
        if (test.title === verdict.testname)
            return test;
    }
    throw new Error(`no test to prune in ${verdict.file}: ${verdict.testname}`);
}

function buildLineRange(sourceLines: string[], start: number, end: number): LineRange {
    return { start, end, textStart: sourceLines[start - 1].trim() };
}

// The function goes only when each test that names it goes.
function isFunctionPruned(record: TestRecord, tests: TestRecord[], prunes: Map<string, VerdictRecord>): boolean {
    for (const test of tests) {
        const isSharing = test.functionStartLine === record.functionStartLine;
        const isPruned = prunes.has(formatTestKey(test.file, test.title));
        const isLiveUser = isSharing && !isPruned;
        if (isLiveUser)
            return false;
    }
    return true;
}

function buildRecordRanges(repoRoot: string, verdict: VerdictRecord, prunes: Map<string, VerdictRecord>, listedFunctions: Set<string>): LineRange[] {
    const tests = listTestsInFile(repoRoot, verdict.file).tests;
    const record = findTestRecord(tests, verdict);
    const sourceLines = readFileSync(`${repoRoot}/${verdict.file}`, "utf8").split("\n");
    const ranges = [buildLineRange(sourceLines, record.callStartLine, record.callEndLine)];
    const functionKey = JSON.stringify([record.file, record.functionStartLine]);
    const isNew = record.functionStartLine > 0 && !listedFunctions.has(functionKey);
    const isTurnedOff = isNew && isFunctionPruned(record, tests, prunes);
    if (isTurnedOff) {
        listedFunctions.add(functionKey);
        ranges.push(buildLineRange(sourceLines, record.functionStartLine, record.functionEndLine));
    }
    return ranges;
}

function listNames(names: TestName[]): string[] {
    const lines: string[] = [];
    for (const { file, testname } of names)
        lines.push(`${file} | ${testname}`);
    return lines;
}

function listBadLines(badRecords: BadRecord[]): string[] {
    const lines: string[] = [];
    for (const { part, file, testname, reason } of badRecords)
        lines.push(`${part} | ${file} | ${testname} | ${reason}`);
    return lines;
}

// The file holds the full lists. The print holds no test names, so a bad run stays short.
function emitNotUsed(notUsedPath: string, { unjudged, badRecords, unanswered }: VerdictRead): void {
    const unjudgedCount = `${unjudged.length} tests have no final verdict`;
    const badLines = [`${badRecords.length} bad records`, ...listBadLines(badRecords)];
    const unansweredCount = `${unanswered.length} tests have no answer from the agent`;
    const full = [unjudgedCount, ...listNames(unjudged), ...badLines, unansweredCount, ...listNames(unanswered)];
    writeFileSync(notUsedPath, `${full.join("\n")}\n`);
    const short = [unjudgedCount, ...badLines, unansweredCount, `Full lists: ${notUsedPath}`];
    process.stdout.write(`${short.join("\n")}\n`);
}

export function writePruneList(repoRoot: string, verdictsFolder: string, pruneListPath: string): void {
    const verdicts = readVerdicts(repoRoot, verdictsFolder);
    const prunes = listPruneVerdicts(verdicts.records);
    const listedFunctions = new Set<string>();
    const records: PruneRecord[] = [];
    for (const verdict of prunes.values())
        records.push({ ...verdict, lines: buildRecordRanges(repoRoot, verdict, prunes, listedFunctions) });
    writeFileSync(pruneListPath, `${JSON.stringify(records, undefined, 4)}\n`);
    emitNotUsed(resolve(dirname(pruneListPath), "not-used.txt"), verdicts);
}

function main(): void {
    const [verdictsPath, pruneListPath] = process.argv.slice(2);
    const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
    writePruneList(repoRoot, verdictsPath, pruneListPath);
}

if (import.meta.main) {
    main();
}
