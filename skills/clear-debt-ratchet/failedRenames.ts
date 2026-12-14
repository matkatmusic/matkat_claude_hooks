// #!/usr/bin/env bun
/* Out of use: S_TURN_OFF_OLD. The sketch keeps no list of given-up files.
// Usage: bun failedRenames.ts '<json list of file paths>'. A listed file gets no more fix work.
import { resolve } from "node:path";
import { addPutBackFiles, readLapState, writeLapState } from "./lapState.ts";
import { readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import type { RenameUnit } from "./renameUnits.ts";
import type { NameGroup } from "./splitUnitsByNameClash.ts";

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

interface LapDebt {
    log: DebtLog;
    splitFiles: string[];
    fixFiles: string[];
}

function removePutBackLogEntries(repoRoot: string, log: DebtLog, putBackFiles: string[]): DebtLog {
    const files: DebtLog["files"] = {};
    const details: DebtLog["details"] = {};
    for (const path of Object.keys(log.details)) {
        const isPutBack = putBackFiles.includes(resolve(repoRoot, path));
        if (isPutBack)
            continue;
        files[path] = log.files[path];
        details[path] = log.details[path];
    }
    // The total stays: the debt of a put-back file is still debt.
    return { ...removeFailedRenameEntries(repoRoot, log, putBackFiles), files, details };
}

// A put-back file gets no more work in this run.
export function removePutBackWork(repoRoot: string, debt: LapDebt, putBackFiles: string[]): LapDebt {
    const log = removePutBackLogEntries(repoRoot, debt.log, putBackFiles);
    const splitFiles = removeFailedRenameFiles(repoRoot, debt.splitFiles, putBackFiles);
    return { log, splitFiles, fixFiles: removeFailedRenameFiles(repoRoot, debt.fixFiles, putBackFiles) };
}

// A source file and its test files change names together, so one put-back file stops all of them.
export function removePutBackUnits(units: RenameUnit[], putBackFiles: string[]): RenameUnit[] {
    const openUnits: RenameUnit[] = [];
    for (const unit of units) {
        let hasPutBack = false;
        for (const oldPath of unit.renames.keys()) {
            const isPutBack = putBackFiles.includes(oldPath);
            if (isPutBack)
                hasPutBack = true;
        }
        if (!hasPutBack)
            openUnits.push(unit);
    }
    return openUnits;
}

// Files that share a new name get picks that depend on each other, so the whole group waits.
export function addPutBackGroups(repoRoot: string, groups: NameGroup[]): void {
    for (const group of groups) {
        const openUnits = removePutBackUnits(group.units, readLapState(repoRoot).putBackFiles);
        const hasPutBack = openUnits.length < group.units.length;
        if (!hasPutBack)
            continue;
        // No open unit: an earlier lap skipped the group, or the guard named every file.
        const isNewSkip = openUnits.length > 0;
        if (isNewSkip)
            addPutBackGroup(repoRoot, group);
    }
}

function addPutBackGroup(repoRoot: string, group: NameGroup): void {
    const filePaths: string[] = [];
    for (const unit of group.units)
        filePaths.push(...unit.renames.keys());
    addPutBackFiles(repoRoot, filePaths);
    for (const filePath of filePaths)
        console.log(`left for you: ${filePath}: it shares a new name with a file that was put back, so it keeps its name.`);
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
*/
