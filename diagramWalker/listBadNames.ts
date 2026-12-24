#!/usr/bin/env bun
// Usage: bun listBadNames.ts <repoFolder>. Prints one line for each function name that has no verb.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getEslintLineEnd } from "../debt-ratchet/debtEslint.ts";
import { readDebtPaths, type DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { executeDebtReport } from "./listDebt.ts";

type EslintMessage = NonNullable<DebtLog["details"][string]["eslintMessages"]>[number];

// The message points at the first letter of the name.
function readFunctionName(sourceText: string, message: EslintMessage): string {
    const sourceLine = sourceText.replace(/^\u{feff}/u, "").split(getEslintLineEnd())[message.line - 1];
    const nameMatch = sourceLine.slice(message.column - 1).match(/^[\w$]+/);
    if (nameMatch === null)
        throw new Error(`No function name at line ${message.line} column ${message.column}`);
    return nameMatch[0];
}

function listBadNameLinesOfFile(path: string, messages: EslintMessage[], repoFolder: string): string[] {
    const sourceText = readFileSync(resolve(repoFolder, path), "utf8");
    const lines: string[] = [];
    // const counts: Record<string, number> = {};
    for (const message of messages) {
        const isFunctionNameMessage = message.message.startsWith("Function names need a verb");
        if (!isFunctionNameMessage)
            continue;
        // const line = `${path}: Function names need a verb: ${readFunctionName(sourceText, message)}`;
        // counts[line] = (counts[line] ?? 0) + 1;
        // lines.push(counts[line] === 1 ? line : `${line} (${counts[line]})`);
        lines.push(`${path}:${message.line}: Function names need a verb: ${readFunctionName(sourceText, message)}`);
    }
    return lines;
}

export function listBadNameLines(log: DebtLog, repoFolder: string): string[] {
    const lines: string[] = [];
    for (const [path, detail] of Object.entries(log.details))
        lines.push(...listBadNameLinesOfFile(path, detail.eslintMessages ?? [], repoFolder));
    return lines;
}

function main(): void {
    const repoFolder = process.argv[2];
    if (repoFolder === undefined)
        throw new Error("Usage: bun listBadNames.ts <repoFolder>");
    executeDebtReport(repoFolder);
    const log: DebtLog = JSON.parse(readFileSync(readDebtPaths(repoFolder).logPath, "utf8"));
    for (const line of listBadNameLines(log, repoFolder))
        console.log(line);
}

if (import.meta.main)
    main();
