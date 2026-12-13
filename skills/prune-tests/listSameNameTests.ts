#!/usr/bin/env bun
// Prints each test whose title another test of the project already has. Changes no file.
import { getRepoTopLevelFolder } from "../prune-shared-tasklist/skillBodyEmitter.ts";
import { listDuplicateTests } from "./listDuplicateTests.ts";
import { listTestFiles } from "./listTestChunks.ts";
import { listTestsInFile, type TestList, type TestRecord, type UnsupportedTest } from "./listTests.ts";

// export function listSameNameTests(tests: TestRecord[]): TestRecord[] {
export function listSameNameTests<NamedTest extends Pick<TestRecord, "title">>(tests: NamedTest[]): NamedTest[] {
    const uniqueTests = new Set<string>();
    // const sameNameTests: TestRecord[] = [];
    const sameNameTests: NamedTest[] = [];
    for (const record of tests) {
        const count = uniqueTests.size;
        uniqueTests.add(record.title);
        if (count === uniqueTests.size)
            sameNameTests.push(record);
    }
    return sameNameTests;
}

function compareStartLines(left: TestRecord, right: TestRecord): number {
    return left.callStartLine - right.callStartLine;
}

// The caller gives the files sorted, so the first file of a title is always the same.
export function listTestsOfFiles(repoRoot: string, files: string[]): TestList {
    const tests: TestRecord[] = [];
    const unsupported: UnsupportedTest[] = [];
    for (const file of files) {
        const fileTests = listTestsInFile(repoRoot, file);
        tests.push(...fileTests.tests.sort(compareStartLines));
        unsupported.push(...fileTests.unsupported);
    }
    return { tests, unsupported };
}

export function listFileRepeats(unsupported: UnsupportedTest[]): UnsupportedTest[] {
    const fileRepeats: UnsupportedTest[] = [];
    for (const entry of unsupported) {
        const isFileRepeat = entry.why === "same title two times in this file";
        if (isFileRepeat)
            fileRepeats.push(entry);
    }
    return fileRepeats;
}

function printFileRepeats(unsupported: UnsupportedTest[]): number {
    const fileRepeats = listFileRepeats(unsupported);
    for (const entry of fileRepeats)
        console.log(`${entry.file}:${entry.line} | needs a new name (two times in this file)`);
    return fileRepeats.length;
}

function listExactCopyKeys(tests: TestRecord[]): Set<string> {
    const copyKeys = new Set<string>();
    for (const duplicate of listDuplicateTests(tests))
        copyKeys.add(JSON.stringify([duplicate.file, duplicate.testname]));
    return copyKeys;
}

function main(): void {
    const repoRoot = getRepoTopLevelFolder();
    // The files come sorted from git.
    const { tests, unsupported } = listTestsOfFiles(repoRoot, listTestFiles(repoRoot));
    const copyKeys = listExactCopyKeys(tests);
    const sameNameTests = listSameNameTests(tests);
    for (const record of sameNameTests) {
        const isExactCopy = copyKeys.has(JSON.stringify([record.file, record.title]));
        const advice = isExactCopy ? "exact copy" : "needs a new name";
        console.log(`${record.file}:${record.callStartLine} | ${record.title} | ${advice}`);
    }
    const fileRepeatCount = printFileRepeats(unsupported);
    console.log(`${sameNameTests.length + fileRepeatCount} tests share a name`);
}

if (import.meta.main) {
    main();
}
