#!/usr/bin/env bun
// Writes what the run changed, what stays and which tests are lost.
import { writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { listFileHashes } from "./fileHashes.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { getRunStatePath, getStartTestsPath, readRunState } from "./runState.ts";
import { listChangedPaths } from "./testGuardChangedFiles.ts";
import { listTestLosses } from "./testLosses.ts";

export function getRemainingDebtPath(repoRoot: string): string {
    return `${dirname(getRunStatePath(repoRoot))}/remainingDebt.txt`;
}

function listLostTestLines(repoRoot: string): string[] {
    const lines: string[] = [];
    for (const { line } of listTestLosses(repoRoot, getStartTestsPath(repoRoot)))
        lines.push(line);
    return lines;
}

function writeRunReport(repoRoot: string, debtCounts: Record<string, number>) {
    const changedPaths = listChangedPaths(readRunState(repoRoot).startFileHashes, listFileHashes(repoRoot));
    const changedFilesPath = `${dirname(getRunStatePath(repoRoot))}/changedFiles.txt`;
    writeFileSync(changedFilesPath, [...changedPaths, ""].join("\n"));
    const lostTests = listLostTestLines(repoRoot);
    return { changedFilesCount: changedPaths.length, changedFilesPath, debtCounts, remainingDebtPath: getRemainingDebtPath(repoRoot), lostTests };
}

function main(): void {
    const { repoRoot } = readDebtPaths(process.cwd());
    console.log(JSON.stringify(writeRunReport(repoRoot, JSON.parse(process.argv[2]))));
}

if (import.meta.main) {
    main();
}
