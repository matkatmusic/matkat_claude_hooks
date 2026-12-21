#!/usr/bin/env bun
// Usage: bun writeDebtPrompts.ts <repoFolder> <debtLogPath> [picks]. With picks the prompt files hold no rename command: they name each function to pick a name for. Writes a prompt file for each file to fix. Prints each prompt path.
import { readDebtPaths, sortDebtFixes, type DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { listRunnerLinesWithRenames } from "../skills/clear-debt-ratchet/listRunnerLinesWithRenames.ts";
import { writePromptFiles } from "../skills/clear-debt-ratchet/writePromptFiles.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

// With no file to fix the prompt folder stays as it is: the repo gets no new folder.
// export function writeDebtPromptFiles(repoFolder: string, log: DebtLog, maxFileLines: number): string[] {
export function writeDebtPromptFiles(repoFolder: string, log: DebtLog, maxFileLines: number, asksForPicks = false): string[] {
    const { fixFiles } = sortDebtFixes(log, maxFileLines);
    if (fixFiles.length === 0)
        return [];
    const { repoRoot } = readDebtPaths(repoFolder);
    // The picks form has no rename command lines: undefined gives the runner lines of the Python runners only.
    const runnerLines = asksForPicks ? undefined : listRunnerLinesWithRenames(repoRoot, log, fixFiles);
    // const promptFiles = writePromptFiles(repoRoot, log, fixFiles, listRunnerLinesWithRenames(repoRoot, log, fixFiles));
    const promptFiles = writePromptFiles(repoRoot, log, fixFiles, runnerLines, undefined, [], asksForPicks);
    const promptPaths: string[] = [];
    for (const [, promptPath] of promptFiles)
        promptPaths.push(promptPath);
    return promptPaths;
}

function main(): void {
    const [repoFolder, logPath, switchWord] = process.argv.slice(2);
    if (repoFolder === undefined || logPath === undefined)
        throw new Error("Usage: bun writeDebtPrompts.ts <repoFolder> <debtLogPath> [picks]");
    const asksForPicks = switchWord === "picks";
    const isUnknownSwitch = switchWord !== undefined && !asksForPicks;
    if (isUnknownSwitch)
        throw new Error(`The third argument can only be picks: ${switchWord}`);
    const { log, maxFileLines } = readDebtLogFile(logPath);
    for (const promptPath of writeDebtPromptFiles(repoFolder, log, maxFileLines, asksForPicks))
        console.log(promptPath);
}

if (import.meta.main)
    main();
