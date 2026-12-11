#!/usr/bin/env bun
// Usage: bun failedRenames.ts '<json list of file paths>'. A file in the list gets no more rename or fix work.
import { resolve } from "node:path";
import { readLapState, writeLapState } from "./lapState.ts";
import { readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";

export function addFailedRenames(repoRoot: string, failedPaths: string[]): void {
    const state = readLapState(repoRoot);
    const filePaths = new Set(state.failedRenameFiles);
    for (const failedPath of failedPaths)
        filePaths.add(resolve(repoRoot, failedPath));
    writeLapState(repoRoot, { ...state, failedRenameFiles: [...filePaths] });
}

// The paths of the list that have no failed rename.
export function removeFailedRenameFiles(repoRoot: string, paths: string[], failedRenameFiles: string[]): string[] {
    const openPaths: string[] = [];
    for (const path of paths) {
        const hasFailed = failedRenameFiles.includes(resolve(repoRoot, path));
        if (!hasFailed)
            openPaths.push(path);
    }
    return openPaths;
}

export function removeFailedRenameEntries(repoRoot: string, log: DebtLog, failedRenameFiles: string[]): DebtLog {
    const exportedFunctionsToRename: NonNullable<DebtLog["exportedFunctionsToRename"]> = [];
    for (const rename of log.exportedFunctionsToRename ?? []) {
        const hasFailed = failedRenameFiles.includes(resolve(repoRoot, rename.path));
        if (!hasFailed)
            exportedFunctionsToRename.push(rename);
    }
    return { ...log, exportedFunctionsToRename };
}

// The given up files that the log still lists for a rename, each one time.
export function listUnreportedRenameFiles(repoRoot: string, log: DebtLog, failedRenameFiles: string[], reportedFiles: string[]): string[] {
    const filePaths = new Set<string>();
    for (const rename of log.exportedFunctionsToRename ?? []) {
        const filePath = resolve(repoRoot, rename.path);
        const hasFailed = failedRenameFiles.includes(filePath);
        if (!hasFailed)
            continue;
        const isReported = reportedFiles.includes(filePath);
        if (!isReported)
            filePaths.add(filePath);
    }
    return [...filePaths];
}

function main(): void {
    const failedPaths: string[] = JSON.parse(process.argv[2]);
    addFailedRenames(readDebtPaths(process.cwd()).repoRoot, failedPaths);
    console.log(JSON.stringify({ recordedCount: failedPaths.length }));
}

if (import.meta.main)
    main();
