#!/usr/bin/env bun
// Usage: bun listRenameItems.ts <repoFolder> <debtLogPath>. Prints one line for each debt item that a name pick can fix.
import { SameNameMessage } from "../debt-ratchet/debtSameFunctionName.ts";
import { DebtKind } from "../skills/clear-debt-ratchet/debtKinds.ts";
import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { buildRunDebt } from "../skills/clear-debt-ratchet/runDebt.ts";
import { listBadNameLines } from "./listBadNames.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

// A function with both messages gets one line, because two picks for one function make a refused pick.
function addSameNameLines(lines: string[], path: string, line: number, message: string): void {
    const [, name, place] = message.match(/`(.+?)`\. The other is at (.+)\. Give this function/)!;
    const verbLineIndex = lines.indexOf(`${path}:${line}: Function names need a verb: ${name}`);
    if (verbLineIndex !== -1)
        lines.splice(verbLineIndex, 1);
    lines.push(`${path}:${line}: Two functions have the name: ${name}. The other is at ${place}.`);
}

export function listRenameItemLines(log: DebtLog, repoFolder: string): string[] {
    // The log holds Python and TypeScript function names in the same messages.
    const lines = listBadNameLines(log, repoFolder);
    for (const [path, detail] of Object.entries(log.details)) {
        for (const { line, message } of detail.eslintMessages ?? []) {
            if (message.startsWith(SameNameMessage.Start))
                addSameNameLines(lines, path, line, message);
        }
    }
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
