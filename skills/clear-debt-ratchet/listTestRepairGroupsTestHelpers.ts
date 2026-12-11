// test-helpers
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import type { TestRepairChunk } from "./listTestRepairGroups.ts";

export function createFolder(files: Record<string, string>): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/test groups-`));
    for (const [name, text] of Object.entries(files))
        writeFileSync(`${folder}/${name}`, text);
    return folder;
}

export function createSharedFolder(testFileCount: number): string {
    const files: Record<string, string> = { "shared.ts": "\n" };
    for (let index = 1; index <= testFileCount; index++)
        files[`t${String(index).padStart(2, "0")}.test.ts`] = 'import "./shared.ts";\n';
    return createFolder(files);
}

export function listFailingTests(folder: string, ...names: string[]): { file: string; name: string }[] {
    const failingTests: { file: string; name: string }[] = [];
    for (const name of names)
        failingTests.push({ file: `${folder}/${name}.test.ts`, name });
    return failingTests;
}

export function listJobCounts(chunks: TestRepairChunk[]): number[] {
    const jobCounts: number[] = [];
    for (const chunk of chunks)
        jobCounts.push(chunk.jobs.length);
    return jobCounts;
}
