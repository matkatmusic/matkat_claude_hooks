#!/usr/bin/env bun
// Usage: bun sortDebt.ts <repoFolder>. Splits the whole debt log into one queue per work type.
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createTeamFileLock, removeTeamFileLock } from "../../shared/fileLock.ts";
import { readDebtPaths, type DebtLog } from "../../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { getDebtFile } from "../../skills/clear-debt-ratchet/stuckItems.ts";
import { getWorkTypeOfLine, WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { listDebtItemLines } from "../listDebtItems.ts";
import { readDebtLogFile } from "../readDebtLogFile.ts";
import { addAttentionLines, filterAttentionLines, removeGoneEntries } from "./attentionList.ts";
import { getPoolFolder, getQueuePath, readLines, writeJobs, writeLines } from "./workFiles.ts";

// A job takes all lines of one file. A later lap lists the other files again.
function listLinesOfFirstFiles(debtLines: string[], lineLimit: number): string[] {
    const files = new Set<string>();
    const keptLines: string[] = [];
    for (const debtLine of debtLines) {
        const filePath = getDebtFile(debtLine);
        if (keptLines.length < lineLimit)
            files.add(filePath);
        if (files.has(filePath))
            keptLines.push(debtLine);
    }
    return keptLines;
}

function writeQueues(repoFolder: string, debtLines: string[]): void {
    for (const workType of Object.values(WorkType)) {
        const queueLines: string[] = [];
        for (const debtLine of debtLines) {
            if (getWorkTypeOfLine(debtLine) === workType)
                queueLines.push(debtLine);
        }
        // the function renames fill this queue: a later sort must keep its lines
        const isKept = workType === WorkType.RenameLeftover && existsSync(getQueuePath(repoFolder, workType));
        if (isKept)
            continue;
        // one release applies all picks of the round, and its block has 600 seconds
        const cappedLines = workType === WorkType.SameFunctionName ? listLinesOfFirstFiles(queueLines, 150) : queueLines;
        writeLines(getQueuePath(repoFolder, workType), cappedLines);
    }
}

// No helper edits the exception list, so a person reads its lines. The list then filters them.
function addExceptionListLines(repoFolder: string, debtLines: string[]): void {
    const listLines: string[] = [];
    const messages: string[] = [];
    for (const debtLine of debtLines) {
        const isOfList = getDebtFile(debtLine).endsWith("/.claude_hooks/debt-ratchet/twinExceptions.json");
        if (!isOfList)
            continue;
        listLines.push(debtLine);
        messages.push(debtLine.slice(debtLine.indexOf(": ") + 2));
    }
    if (listLines.length > 0)
        addAttentionLines(repoFolder, listLines, messages.join("; "));
}

export function sortDebtIntoQueues(repoFolder: string, log: DebtLog, maxFileLines: number): void {
    mkdirSync(getPoolFolder(repoFolder), { recursive: true });
    addExceptionListLines(repoFolder, listDebtItemLines(log, maxFileLines));
    removeGoneEntries(repoFolder, listDebtItemLines(log, maxFileLines));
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
