#!/usr/bin/env bun
// Usage: bun sortDebt.ts <repoFolder>. Splits the whole debt log into one queue per work type.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createTeamFileLock, removeTeamFileLock } from "../../shared/fileLock.ts";
import { readDebtPaths, type DebtLog } from "../../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { getWorkTypeOfLine, WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { listDebtItemLines } from "../listDebtItems.ts";
import { readDebtLogFile } from "../readDebtLogFile.ts";
import { filterAttentionLines } from "./attentionList.ts";
import { getPoolFolder, getQueuePath, readLines, writeJobs, writeLines } from "./workFiles.ts";

function writeQueues(repoFolder: string, debtLines: string[]): void {
    for (const workType of Object.values(WorkType)) {
        const queueLines: string[] = [];
        for (const debtLine of debtLines) {
            if (getWorkTypeOfLine(debtLine) === workType)
                queueLines.push(debtLine);
        }
        writeLines(getQueuePath(repoFolder, workType), queueLines);
    }
}

export function sortDebtIntoQueues(repoFolder: string, log: DebtLog, maxFileLines: number): void {
    mkdirSync(getPoolFolder(repoFolder), { recursive: true });
    const lockedPath = join(getPoolFolder(repoFolder), "jobs.json");
    createTeamFileLock(lockedPath);
    writeQueues(repoFolder, filterAttentionLines(repoFolder, listDebtItemLines(log, maxFileLines)));
    writeJobs(repoFolder, []);
    removeTeamFileLock(lockedPath);
}

function printQueueCounts(repoFolder: string): void {
    for (const workType of Object.values(WorkType)) {
        const lineCount = readLines(getQueuePath(repoFolder, workType)).length;
        if (lineCount > 0)
            console.log(`${workType} ${lineCount}`);
    }
}

function main(): void {
    const repoFolder = process.argv[2];
    if (repoFolder === undefined)
        throw new Error("Usage: bun sortDebt.ts <repoFolder>");
    const { log, maxFileLines } = readDebtLogFile(readDebtPaths(repoFolder).logPath);
    sortDebtIntoQueues(repoFolder, log, maxFileLines);
    printQueueCounts(repoFolder);
}

if (import.meta.main)
    main();
