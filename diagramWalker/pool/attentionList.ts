#!/usr/bin/env bun
// Usage: bun attentionList.ts <start|add|leaveOut|print> <repoFolder> [<debtList>]. Keeps the 'needs attention' list of the debt pool.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createTeamFileLock, removeTeamFileLock } from "../../shared/fileLock.ts";
import { getDebtFile } from "../../skills/clear-debt-ratchet/stuckItems.ts";
import { getWorkTypeOfLine, WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { readListLines } from "../readListLines.ts";
import { getPoolFolder, getQueuePath, readJobs, readLines, writeLines } from "./workFiles.ts";

function getUsageText(): string {
    return "Usage: bun attentionList.ts <start|add|addTried|leaveOut|print> <repoFolder> [<debtList>]";
}

function getAttentionPath(repoFolder: string): string {
    return join(getPoolFolder(repoFolder), "needsAttention.txt");
}

function getRefusedPicksPath(repoFolder: string): string {
    return join(getPoolFolder(repoFolder), "refusedPicks.json");
}

// The refusal lines of each file. No file: the program refused no pick yet.
export function readRefusedPicks(repoFolder: string): Record<string, string[]> {
    const refusedPath = getRefusedPicksPath(repoFolder);
    if (!existsSync(refusedPath))
        return {};
    return JSON.parse(readFileSync(refusedPath, "utf8"));
}

export function writeRefusedPicks(repoFolder: string, refusedPicks: Record<string, string[]>): void {
    writeFileSync(getRefusedPicksPath(repoFolder), JSON.stringify(refusedPicks));
}

// The line count of a long-file line changes, so only the file and the work type are compared.
// function getAttentionKey(debtLine: string): string {
//     return `${getDebtFile(debtLine)}\t${getWorkTypeOfLine(debtLine)}`;
// }
// A job passes its type: the text of a failing test line does not tell the type.
function getAttentionKey(debtLine: string, workType = getWorkTypeOfLine(debtLine)): string {
    return `${getDebtFile(debtLine)}\t${workType}`;
}

function listEntryKeys(entries: string[]): Set<string> {
    const entryKeys = new Set<string>();
    for (const entry of entries) {
        const [filePath, workType] = entry.split("\t");
        entryKeys.add(`${filePath}\t${workType}`);
    }
    return entryKeys;
}

function createAttentionList(repoFolder: string): void {
    mkdirSync(getPoolFolder(repoFolder), { recursive: true });
    writeLines(getAttentionPath(repoFolder), []);
    writeRefusedPicks(repoFolder, {});
    writeLines(getQueuePath(repoFolder, WorkType.RenameLeftover), []);
    // The round summary of an older run must not count in this run.
    rmSync(join(getPoolFolder(repoFolder), "results"), { recursive: true, force: true });
    rmSync(join(getPoolFolder(repoFolder), "summary.md"), { force: true });
}

// Takes the pool lock: a caller must not hold it.
export function addAttentionLines(repoFolder: string, debtLines: string[], reason: string, workType?: WorkType): void {
    const lockedPath = join(getPoolFolder(repoFolder), "jobs.json");
    createTeamFileLock(lockedPath);
    const entries = readLines(getAttentionPath(repoFolder));
    const entryKeys = listEntryKeys(entries);
    for (const debtLine of debtLines) {
        const attentionKey = getAttentionKey(debtLine, workType);
        if (entryKeys.has(attentionKey))
            continue;
        entryKeys.add(attentionKey);
        entries.push(`${attentionKey}\t${reason}`);
    }
    writeLines(getAttentionPath(repoFolder), entries);
    removeTeamFileLock(lockedPath);
}

export function readAttentionEntries(repoFolder: string): string[] {
    return readLines(getAttentionPath(repoFolder));
}

// Takes the pool lock: a caller must not hold it.
export function removeAttentionEntries(repoFolder: string, removed: string[]): void {
    const lockedPath = join(getPoolFolder(repoFolder), "jobs.json");
    createTeamFileLock(lockedPath);
    const keptEntries: string[] = [];
    for (const entry of readAttentionEntries(repoFolder)) {
        if (!removed.includes(entry))
            keptEntries.push(entry);
    }
    writeLines(getAttentionPath(repoFolder), keptEntries);
    removeTeamFileLock(lockedPath);
}

// A by-hand entry comes from a bad file name line.
function getLineTypeOfEntry(entryType: string): string {
    if (entryType === WorkType.FileNameByHand)
        return WorkType.FileName;
    return entryType;
}

// A file name scan lists only bad file names.
function isFileNameScan(debtLines: string[]): boolean {
    for (const debtLine of debtLines) {
        if (getWorkTypeOfLine(debtLine) !== WorkType.FileName)
            return false;
    }
    return debtLines.length > 0;
}

function isGoneEntry(entry: string, lineKeys: Set<string>, isNameScan: boolean): boolean {
    const [filePath, entryType] = entry.split("\t");
    // no debt line gives these two types
    const isWithoutDebtLine = entryType === WorkType.RenameLeftover || entryType === WorkType.FailingTest;
    if (isWithoutDebtLine)
        return false;
    const lineType = getLineTypeOfEntry(entryType);
    if (lineKeys.has(`${filePath}\t${lineType}`))
        return false;
    // Only a file name scan can prove that a bad name is gone: other scans can skip file names.
    if (lineType === WorkType.FileName)
        return isNameScan || !existsSync(filePath);
    return !isNameScan;
}

// Takes the pool lock: a caller must not hold it. debtLines is the whole fresh debt list.
export function removeGoneEntries(repoFolder: string, debtLines: string[]): void {
    const lineKeys = new Set<string>();
    for (const debtLine of debtLines)
        lineKeys.add(getAttentionKey(debtLine));
    const isNameScan = isFileNameScan(debtLines);
    const goneEntries: string[] = [];
    for (const entry of readAttentionEntries(repoFolder)) {
        if (isGoneEntry(entry, lineKeys, isNameScan))
            goneEntries.push(entry);
    }
    removeAttentionEntries(repoFolder, goneEntries);
}

function printUnlistedLines(repoFolder: string, debtLines: string[]): void {
    removeGoneEntries(repoFolder, debtLines);
    printLines(filterAttentionLines(repoFolder, debtLines));
}

export function filterAttentionLines(repoFolder: string, debtLines: string[]): string[] {
    const entryKeys = listEntryKeys(readLines(getAttentionPath(repoFolder)));
    const keptLines: string[] = [];
    for (const debtLine of debtLines) {
        if (!entryKeys.has(getAttentionKey(debtLine)))
            keptLines.push(debtLine);
    }
    return keptLines;
}

// A debt line that no job had yet is not listed: its type still gets its turn.
function addTriedLines(repoFolder: string, debtLines: string[]): void {
    const keptLines = new Set(debtLines);
    for (const job of readJobs(repoFolder)) {
        const triedLines: string[] = [];
        for (const line of job.lines) {
            if (keptLines.has(line))
                triedLines.push(line);
        }
        addAttentionLines(repoFolder, triedLines, "still there after a retry", job.workType);
    }
}

// False with no list file: the walk makes the list before its first log.
export function isEveryLineListed(repoFolder: string, debtLines: string[]): boolean {
    if (!existsSync(getAttentionPath(repoFolder)))
        return false;
    return filterAttentionLines(repoFolder, debtLines).length === 0;
}

function printLines(lines: string[]): void {
    for (const line of lines)
        console.log(line);
}

function main(): void {
    const [command, repoFolder, debtList] = process.argv.slice(2);
    if (repoFolder === undefined)
        throw new Error(getUsageText());
    executeCommand(command, repoFolder, debtList);
}

function executeCommand(command: string, repoFolder: string, debtList: string): void {
    if (command === "start")
        createAttentionList(repoFolder);
    else if (command === "add")
        addAttentionLines(repoFolder, readListLines(debtList), "still there after a retry");
    else if (command === "addTried")
        addTriedLines(repoFolder, readListLines(debtList));
    else if (command === "leaveOut")
        // printLines(filterAttentionLines(repoFolder, readListLines(debtList)));
        printUnlistedLines(repoFolder,readListLines(debtList));
    else if (command === "print")
        printLines(readLines(getAttentionPath(repoFolder)));
    else
        throw new Error(getUsageText());
}

if (import.meta.main)
    main();
