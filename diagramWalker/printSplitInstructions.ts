#!/usr/bin/env bun
// Usage: bun printSplitInstructions.ts <debtLogPath>. Prints the split words of the skill for each long file.
import { buildSplitJobLines } from "../skills/clear-debt-ratchet/buildSplitJobLines.ts";
import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { listSplitFilePaths } from "./listSplitFiles.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

export function listSplitInstructionLines(log: DebtLog, maxFileLines: number): string[] {
    const lines: string[] = [];
    for (const path of listSplitFilePaths(log, maxFileLines))
        lines.push(...buildSplitJobLines(path, String(maxFileLines)));
    return lines;
}

function main(): void {
    const logPath = process.argv[2];
    if (logPath === undefined)
        throw new Error("Usage: bun printSplitInstructions.ts <debtLogPath>");
    const { log, maxFileLines } = readDebtLogFile(logPath);
    for (const line of listSplitInstructionLines(log, maxFileLines))
        console.log(line);
}

if (import.meta.main)
    main();
