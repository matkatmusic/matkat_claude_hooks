#!/usr/bin/env bun
// Usage: bun writeDebtPrompts.ts <repoFolder> <debtLogPath>. Writes a prompt file for each file to fix. Prints each prompt path.
import { readDebtPaths, sortDebtFixes, type DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { listRunnerLinesWithRenames } from "../skills/clear-debt-ratchet/listRunnerLinesWithRenames.ts";
import { writePromptFiles } from "../skills/clear-debt-ratchet/writePromptFiles.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

// With no file to fix the prompt folder stays as it is: the repo gets no new folder.
export function writeDebtPromptFiles(repoFolder: string, log: DebtLog, maxFileLines: number): string[] {
    const { fixFiles } = sortDebtFixes(log, maxFileLines);
    if (fixFiles.length === 0)
        return [];
    const { repoRoot } = readDebtPaths(repoFolder);
    const promptFiles = writePromptFiles(repoRoot, log, fixFiles, listRunnerLinesWithRenames(repoRoot, log, fixFiles));
    const promptPaths: string[] = [];
    for (const [, promptPath] of promptFiles)
        promptPaths.push(promptPath);
    return promptPaths;
}

function main(): void {
    const [repoFolder, logPath] = process.argv.slice(2);
    if (repoFolder === undefined || logPath === undefined)
        throw new Error("Usage: bun writeDebtPrompts.ts <repoFolder> <debtLogPath>");
    const { log, maxFileLines } = readDebtLogFile(logPath);
    for (const promptPath of writeDebtPromptFiles(repoFolder, log, maxFileLines))
        console.log(promptPath);
}

if (import.meta.main)
    main();
