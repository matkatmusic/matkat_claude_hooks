// test-helpers
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { VerdictRecord } from "./readVerdicts.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";
import { createChunkText } from "./verdictTestHelpers.ts";
import { writePruneList, type PruneRecord } from "./writePruneList.ts";

// Two calls that share one function, and one call with its own function.
export function createSharedRepo(verdictFiles: Record<string, VerdictRecord[]>): string {
    const sourceLines = ["function checkShared() {", "}", "function checkOwn() {", "}", "test('a', checkShared);", "test('b', checkShared);", "test('c', checkOwn);", ""];
    const files: Record<string, string> = { "a.test.ts": sourceLines.join("\n"), "chunks.json": createChunkText(["a", "b", "c"]) };
    for (const [name, records] of Object.entries(verdictFiles))
        files[`verdicts/${name}`] = JSON.stringify(records);
    return createRepo(files);
}

// A repo with a second repo in the folder sub, as a submodule folder is. The test file is in sub.
export function createNestedRepo(): string {
    const repoRoot = createRepo({ "chunks.json": "[]", "verdicts/duplicates.json":JSON.stringify([{ file: "sub/a.test.ts", testname: "a", verdict: "prune", reason: "r" }]) });
    mkdirSync(`${repoRoot}/sub`);
    spawnSync("git", ["init", "-q"], { cwd: `${repoRoot}/sub` });
    writeFileSync(`${repoRoot}/sub/a.test.ts`, "test('a', () => {});\n");
    return repoRoot;
}

// Runs writePruneList.ts and then applyPruneList.ts from the outer repo root.
export function executePrunePrograms(repoRoot: string): string {
    const writeRun = spawnSync("bun", [`${import.meta.dirname}/writePruneList.ts`, "verdicts", "list.json"], { cwd: repoRoot, encoding: "utf8" });
    const applyRun = spawnSync("bun", [`${import.meta.dirname}/applyPruneList.ts`, "list.json"], { cwd: repoRoot, encoding: "utf8" });
    const errorText = `${writeRun.stderr}${applyRun.stderr}`;
    if (errorText !== "")
        throw new Error(errorText);
    return readFileSync(`${repoRoot}/sub/a.test.ts`, "utf8");
}

// One text for each record: the title and its line ranges.
export function listPrunedRanges(records: PruneRecord[]): string[] {
    const texts: string[] = [];
    for (const record of records) {
        let text = record.testname;
        for (const range of record.lines)
            text = `${text} ${range.start}-${range.end}:${range.textStart}`;
        texts.push(text);
    }
    return texts;
}

export function writeSharedPruneList(verdicts: VerdictRecord[]): string[] {
    const repoRoot = createSharedRepo({ "duplicates.json": verdicts });
    writePruneList(repoRoot, `${repoRoot}/verdicts`, `${repoRoot}/prune-list.json`);
    return listPrunedRanges(JSON.parse(readFileSync(`${repoRoot}/prune-list.json`, "utf8")));
}
