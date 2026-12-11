#!/usr/bin/env bun
// Sets up one prune run: all work that needs no agent is done here. Prints the skill body.
import { readFileSync, writeFileSync } from "node:fs";
import { readDebtPaths } from "../clear-debt-ratchet/orderDebtFixes.ts";
import { getRepoTopLevelFolder } from "../prune-shared-tasklist/skillBodyEmitter.ts";
import { filterUncheckedTests, readKeptLog } from "./keptLog.ts";
import { listDuplicateTests } from "./listDuplicateTests.ts";
import { listLongTestFiles, listTestChunks, listTestFiles } from "./listTestChunks.ts";
import { listTestsInFile, type TestList, type TestRecord } from "./listTests.ts";
import { createOutputFolder } from "./outputFolder.ts";
import type { VerdictRecord } from "./readVerdicts.ts";
import { formatLongFilesBody, formatNotReadList, formatRunBody } from "./skillBodyText.ts";
import { writePruneWorkflow } from "./writePruneWorkflow.ts";

export interface BodyValues {
    typedText: string;
    repoRoot: string;
    maxFileLines: number;
    stamp: string;
}

export function parseMaxAgents(typedText: string): number {
    const text = typedText.trim();
    const wholeNumberAboveZero = /^[1-9]\d*$/;
    const isNumber = wholeNumberAboveZero.test(text);
    if (!isNumber)
        throw new Error(`Usage: /prune-tests <max agents>, for example /prune-tests 5. Got: "${text}"`);
    return Number(text);
}

function readAllTests(repoRoot: string, files: string[]): TestList {
    const allTests: TestList = { tests: [], unsupported: [] };
    for (const file of files) {
        const { tests, unsupported } = listTestsInFile(repoRoot, file);
        allTests.tests.push(...tests);
        // A describe call is not a test. The tests inside it are listed.
        for (const entry of unsupported) {
            if (entry.why !== "describe block")
                allTests.unsupported.push(entry);
        }
    }
    return allTests;
}

function listTestsWithoutCopies(tests: TestRecord[], copies: VerdictRecord[]): TestRecord[] {
    const copyKeys = new Set<string>();
    for (const copy of copies)
        copyKeys.add(JSON.stringify([copy.file, copy.testname]));
    const remainingTests: TestRecord[] = [];
    for (const record of tests) {
        const isCopy = copyKeys.has(JSON.stringify([record.file, record.title]));
        if (!isCopy)
            remainingTests.push(record);
    }
    return remainingTests;
}

function buildRunBody(values: BodyValues, maxAgents: number, files: string[]): string {
    const { repoRoot, stamp } = values;
    const allTests = readAllTests(repoRoot, files);
    const unchecked = filterUncheckedTests(allTests.tests, readKeptLog(repoRoot));
    const outputFolder = createOutputFolder(repoRoot, stamp);
    const verdictsFolder = `${outputFolder}/verdicts`;
    writeFileSync(`${outputFolder}/not-read.txt`, formatNotReadList(allTests.unsupported));
    const copies = listDuplicateTests(unchecked);
    writeFileSync(`${verdictsFolder}/duplicates.json`, `${JSON.stringify(copies, null, 4)}\n`);
    const chunks = listTestChunks(repoRoot, listTestsWithoutCopies(unchecked, copies));
    writeFileSync(`${outputFolder}/chunks.json`, `${JSON.stringify(chunks, null, 4)}\n`);
    const scriptPath = chunks.length > 0 ? writePruneWorkflow(outputFolder, { chunks, maxAgents, verdictsFolder, repoRoot }) : "";
    const counts = { tests: allTests.tests.length, unchecked: unchecked.length, copies: copies.length, chunks: chunks.length };
    return formatRunBody({ repoRoot, outputFolder, scriptPath, counts, unsupported: allTests.unsupported });
}

// A long test file stops the run before any output is made.
export function buildSkillBody(values: BodyValues): string {
    const maxAgents = parseMaxAgents(values.typedText);
    const files = listTestFiles(values.repoRoot);
    const longFiles = listLongTestFiles(values.repoRoot, files, values.maxFileLines);
    const hasLongFiles = longFiles.length > 0;
    if (hasLongFiles)
        return formatLongFilesBody(longFiles, values.maxFileLines);
    return buildRunBody(values, maxAgents, files);
}

function main(): void {
    const typedText = readFileSync(0, "utf8");
    const repoRoot = getRepoTopLevelFolder();
    const { maxFileLines } = readDebtPaths(repoRoot);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    process.stdout.write(buildSkillBody({ typedText, repoRoot, maxFileLines, stamp }));
}

if (import.meta.main) {
    main();
}
