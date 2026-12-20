#!/usr/bin/env bun
// Usage: bun listDebtItems.ts <debtLogPath>. Prints one line for each debt item. The skill code builds the lines.
// import { formatLineShape } from "../skills/clear-debt-ratchet/cycleItems.ts";
import { DebtKind } from "../skills/clear-debt-ratchet/debtKinds.ts";
import { sortDebtFixes, type DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { buildRunDebt, listLongFileLines } from "../skills/clear-debt-ratchet/runDebt.ts";
import { listLongFilesToSplit } from "../skills/clear-debt-ratchet/scanRunDebt.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

// The long file line holds the line count and the limit: a file that gets shorter and is still too long is a new item.
export function listDebtItemLines(log: DebtLog, maxFileLines: number): string[] {
    const { splitFiles } = sortDebtFixes(log, maxFileLines);
    const longFiles = listLongFilesToSplit(log, splitFiles);
    // const debt = buildRunDebt(log, longFiles, [], [], []);
    const debt = buildRunDebt(log, [], [], [], []);
    debt[DebtKind.LongFile].push(...listLongFileLines(log, longFiles, maxFileLines));
    const lines: string[] = [];
    for (const kind of Object.values(DebtKind)) {
        for (const line of debt[kind])
            lines.push(line);
    }
    return lines;
}

function main(): void {
    const logPath = process.argv[2];
    if (logPath === undefined)
        throw new Error("Usage: bun listDebtItems.ts <debtLogPath>");
    const { log, maxFileLines } = readDebtLogFile(logPath);
    for (const line of listDebtItemLines(log, maxFileLines))
        console.log(line);
}

if (import.meta.main)
    main();
