#!/usr/bin/env bun
// Usage: bun listSplitFiles.ts <debtLogPath>. Prints each file that is longer than the line limit. The skill code picks them.
import { sortDebtFixes, type DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { listLongFilesToSplit } from "../skills/clear-debt-ratchet/scanRunDebt.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

export function listSplitFilePaths(log: DebtLog, maxFileLines: number): string[] {
    const { splitFiles } = sortDebtFixes(log, maxFileLines);
    return listLongFilesToSplit(log, splitFiles);
}

function main(): void {
    const logPath = process.argv[2];
    if (logPath === undefined)
        throw new Error("Usage: bun listSplitFiles.ts <debtLogPath>");
    const { log, maxFileLines } = readDebtLogFile(logPath);
    for (const line of listSplitFilePaths(log, maxFileLines))
        console.log(line);
}

if (import.meta.main)
    main();
