// test-helpers
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRepo } from "./tempRepoTestHelpers.ts";
import type { PruneRecord } from "./writePruneList.ts";

export function createPruneRecord(file: string, testname: string, start: number, end: number, textStart: string): PruneRecord {
    return { file, testname, verdict: "prune", reason: "r", lines: [{ start, end, textStart }] };
}

export function createApplyRepo(files: Record<string, string>, records: PruneRecord[]): string {
    return createRepo({ ...files, "prune-list.json": JSON.stringify(records) });
}

export function executeApplyProgram(repoRoot: string): SpawnSyncReturns<string> {
    const program = `${import.meta.dirname}/applyPruneList.ts`;
    return spawnSync("bun", [program, "prune-list.json"], { cwd: repoRoot, encoding: "utf8" });
}

export function readRepoFile(repoRoot: string, file: string): string {
    return readFileSync(`${repoRoot}/${file}`, "utf8");
}

export function writeRepoFile(repoRoot: string, file: string, text: string): void {
    writeFileSync(`${repoRoot}/${file}`, text);
}
