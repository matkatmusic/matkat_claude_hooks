#!/usr/bin/env bun
// Usage: bun writeDebtPrompts.ts <repoFolder> <debtLogPath> [picks]. With picks the prompt files hold no rename command: they name each function to pick a name for. Writes a prompt file for each file to fix. Prints each prompt path.
import { readDebtPaths, sortDebtFixes, type DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { listRunnerLinesWithRenames } from "../skills/clear-debt-ratchet/listRunnerLinesWithRenames.ts";
import { writePromptFiles } from "../skills/clear-debt-ratchet/writePromptFiles.ts";
import { getWorkTypeOfLine, WorkType } from "../skills/clear-debt-ratchet/workTypes.ts";
import type { EslintMessage } from "../debt-ratchet/debtEslint.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

function listMessagesOfTypes(path: string, messages: EslintMessage[], workTypes: WorkType[]): EslintMessage[] {
    const keptMessages: EslintMessage[] = [];
    for (const entry of messages) {
        const isKeptType = workTypes.includes(getWorkTypeOfLine(`${path}: ${entry.message}`));
        if (isKeptType)
            keptMessages.push(entry);
    }
    return keptMessages;
}

// buildFixPrompt reads more than the messages, so each field has its own filter.
function filterDetail(path: string, detail: DebtLog["details"][string], workTypes: WorkType[]): DebtLog["details"][string] {
    const eslintMessages = listMessagesOfTypes(path, detail.eslintMessages ?? [], workTypes);
    const eslintLines: number[] = [];
    for (const entry of eslintMessages)
        eslintLines.push(entry.line);
    const longCommentLines = workTypes.includes(WorkType.Other) ? detail.longCommentLines : [];
    const missingTest = workTypes.includes(WorkType.TestDebt) && detail.missingTest;
    return { ...detail, eslintMessages, eslintLines, longCommentLines, missingTest };
}

function filterLog(log: DebtLog, workTypes: WorkType[]): DebtLog {
    const files: DebtLog["files"] = {};
    const details: DebtLog["details"] = {};
    for (const path of Object.keys(log.files)) {
        details[path] = filterDetail(path, log.details[path], workTypes);
        files[path] = details[path].eslintLines.length + details[path].longCommentLines.length + Number(details[path].missingTest);
    }
    const exportedFunctionsToRename = workTypes.includes(WorkType.FunctionName) ? log.exportedFunctionsToRename : [];
    return { ...log, files, details, exportedFunctionsToRename };
}

// A step with work types also edits a long file.
function listFilesToFix(log: DebtLog, maxFileLines: number, workTypes: WorkType[]): string[] {
    const { splitFiles, fixFiles } = sortDebtFixes(log, maxFileLines);
    if (workTypes.length === 0)
        return fixFiles;
    for (const path of splitFiles) {
        if (log.files[path] > 0)
            fixFiles.push(path);
    }
    return fixFiles;
}

// With no file to fix the prompt folder stays as it is: the repo gets no new folder.
// export function writeDebtPromptFiles(repoFolder: string, log: DebtLog, maxFileLines: number): string[] {
export function writeDebtPromptFiles(repoFolder: string, fullLog: DebtLog, maxFileLines: number, asksForPicks = false, workTypes: WorkType[] = []): string[] {
    const log = workTypes.length === 0 ? fullLog : filterLog(fullLog, workTypes);
    const fixFiles = listFilesToFix(log, maxFileLines, workTypes);
    if (fixFiles.length === 0)
        return [];
    const { repoRoot } = readDebtPaths(repoFolder);
    // The picks form has no rename command lines: undefined gives the runner lines of the Python runners only.
    const runnerLines = asksForPicks ? undefined : listRunnerLinesWithRenames(repoRoot, log, fixFiles);
    // const promptFiles = writePromptFiles(repoRoot, log, fixFiles, listRunnerLinesWithRenames(repoRoot, log, fixFiles));
    const promptFiles = writePromptFiles(repoRoot, log, fixFiles, runnerLines, undefined, [], asksForPicks, workTypes);
    const promptPaths: string[] = [];
    for (const [, promptPath] of promptFiles)
        promptPaths.push(promptPath);
    return promptPaths;
}

function readPromptOptions(optionWords: string[]): { asksForPicks: boolean; workTypes: WorkType[] } {
    let asksForPicks = false;
    const workTypes: WorkType[] = [];
    for (const optionWord of optionWords) {
        const isWorkType = Object.values(WorkType).includes(optionWord as WorkType);
        if (optionWord === "picks")
            asksForPicks = true;
        else if (isWorkType)
            workTypes.push(optionWord as WorkType);
        else
            throw new Error(`Each argument after the log path is picks or a work type: ${optionWord}`);
    }
    return { asksForPicks, workTypes };
}

function main(): void {
    const [repoFolder, logPath, ...optionWords] = process.argv.slice(2);
    if (repoFolder === undefined || logPath === undefined)
        throw new Error("Usage: bun writeDebtPrompts.ts <repoFolder> <debtLogPath> [picks] [workType...]");
    const { asksForPicks, workTypes } = readPromptOptions(optionWords);
    const { log, maxFileLines } = readDebtLogFile(logPath);
    for (const promptPath of writeDebtPromptFiles(repoFolder, log, maxFileLines, asksForPicks, workTypes))
        console.log(promptPath);
}

if (import.meta.main)
    main();
