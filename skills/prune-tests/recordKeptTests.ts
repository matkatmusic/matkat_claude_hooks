#!/usr/bin/env bun
// Usage: bun recordKeptTests.ts <verdicts folder>. Saves each kept test in the kept log of the repo.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { getRepoTopLevelFolder } from "../prune-shared-tasklist/skillBodyEmitter.ts";
import { formatKeptKey, getKeptLogPath, readKeptLog, type KeptTest } from "./keptLog.ts";
import { listTestsInFile, type TestRecord } from "./listTests.ts";
import { type VerdictRecord } from "./readVerdicts.ts";
import { readVerdicts } from "./readVerdictsPart2.ts";

function findTestRecord(repoRoot: string, verdict: VerdictRecord): TestRecord {
    for (const record of listTestsInFile(repoRoot, verdict.file).tests) {
        if (record.title === verdict.testname)
            return record;
    }
    throw new Error(`No test has the title ${verdict.testname} in ${verdict.file}`);
}

function readKeptEntries(repoRoot: string): Map<string, KeptTest> {
    const entries = new Map<string, KeptTest>();
    for (const keptTest of readKeptLog(repoRoot))
        entries.set(formatKeptKey(keptTest.test, keptTest.fingerprint), keptTest);
    return entries;
}

function writeKeptLog(repoRoot: string, entries: Map<string, KeptTest>): void {
    const logPath = getKeptLogPath(repoRoot);
    mkdirSync(dirname(logPath), { recursive: true });
    writeFileSync(logPath, `${JSON.stringify([...entries.values()], null, 4)}\n`);
}

function addKeptTests(repoRoot: string, verdictsFolder: string): number {
    const entries = readKeptEntries(repoRoot);
    let keptCount = 0;
    for (const verdict of readVerdicts(repoRoot, verdictsFolder).records) {
        if (verdict.verdict !== "keep")
            continue;
        const { title, fingerprint } = findTestRecord(repoRoot, verdict);
        entries.set(formatKeptKey(title, fingerprint), { test: title, fingerprint, reason: verdict.reason });
        keptCount++;
    }
    writeKeptLog(repoRoot, entries);
    return keptCount;
}

function main(): void {
    const keptCount = addKeptTests(getRepoTopLevelFolder(), process.argv[2]!);
    console.log(`kept ${keptCount} tests`);
}

if (import.meta.main) {
    main();
}
