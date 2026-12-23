#!/usr/bin/env bun
// Usage: bun listRenameItems.ts <repoFolder> <debtLogPath>. Prints one line for each debt item that a name pick can fix.
import { DebtKind } from "../skills/clear-debt-ratchet/debtKinds.ts";
import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { buildRunDebt } from "../skills/clear-debt-ratchet/runDebt.ts";
import { listBadNameLines } from "./listBadNames.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

export function listRenameItemLines(log: DebtLog, repoFolder: string): string[] {
    // The log holds Python and TypeScript function names in the same messages.
    const lines = listBadNameLines(log, repoFolder);
    if (log.isFileNameLayer)
        lines.push(...buildRunDebt(log, [], [], [], [])[DebtKind.FileName]);
    return lines;
}

function main(): void {
    const [repoFolder, debtLogPath] = process.argv.slice(2);
    const usageText = "Usage: bun listRenameItems.ts <repoFolder> <debtLogPath>";
    if (repoFolder === undefined)
        throw new Error(usageText);
    if (debtLogPath === undefined)
        throw new Error(usageText);
    const { log } = readDebtLogFile(debtLogPath);
    for (const line of listRenameItemLines(log, repoFolder))
        console.log(line);
}

if (import.meta.main)
    main();
