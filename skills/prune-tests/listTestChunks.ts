// The test files of a repo, and the chunks that one agent reads.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { relative } from "node:path";
import { countFileLines } from "../../debt-ratchet/debtCompute.ts";
import { listTestRepairGroups } from "../clear-debt-ratchet/listTestRepairGroups.ts";
import type { FailingTest } from "../clear-debt-ratchet/listTestRepairBatches.ts";
import type { TestRecord } from "./listTests.ts";

export interface ChunkFile {
    file: string;
    titles: string[];
}

export interface TestChunk {
    files: ChunkFile[];
}

export function listTestFiles(repoRoot: string): string[] {
    const listing = execFileSync("git", ["ls-files", "-z", "--recurse-submodules", "--","*.test.ts", "*.spec.ts"], { cwd: repoRoot, encoding: "utf8" });
    const testFiles: string[] = [];
    for (const file of listing.split("\0")) {
        const hasName = file !== "";
        const isOnDisk = existsSync(`${repoRoot}/${file}`);
        const isTestFile = hasName && isOnDisk;
        if (isTestFile)
            testFiles.push(file);
    }
    return testFiles;
}

export function listLongTestFiles(repoRoot: string, files: string[], maxFileLines: number): string[] {
    const longFiles: string[] = [];
    for (const file of files) {
        const lineCount = countFileLines(`${repoRoot}/${file}`);
        if (lineCount > maxFileLines)
            longFiles.push(file);
    }
    return longFiles;
}

function listGroupedFiles(repoRoot: string, uncheckedTests: TestRecord[]): ReturnType<typeof listTestRepairGroups> {
    const failingTests: FailingTest[] = [];
    for (const record of uncheckedTests)
        failingTests.push({ file: `${repoRoot}/${record.file}`, name: record.title });
    return listTestRepairGroups(failingTests);
}

export function listTestChunks(repoRoot: string, uncheckedTests: TestRecord[]): TestChunk[] {
    const testChunks: TestChunk[] = [];
    for (const group of listGroupedFiles(repoRoot, uncheckedTests)) {
        for (const chunk of group) {
            const files: ChunkFile[] = [];
            for (const job of chunk.jobs)
                files.push({ file: relative(repoRoot, job.sourcePath), titles: job.testNames });
            testChunks.push({ files });
        }
    }
    return testChunks;
}
