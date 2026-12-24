#!/usr/bin/env bun
// Usage: bun printWorkInstructions.ts <repoFolder> <walkName>. Prints the instructions of the job of one walk. Writes no file.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fillTemplate } from "../../claude-tmux/shared/chatSwap.ts";
import { buildWalkerSplitJobLines } from "../../skills/clear-debt-ratchet/buildSplitJobLines.ts";
import { getPromptsFolder } from "../../skills/clear-debt-ratchet/fixWorkflowFolder.ts";
import { readDebtPaths } from "../../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { readRefusedPicks } from "./attentionList.ts";
import { readTestFileOutput } from "./checkJob.ts";
import { listNameFacts, listTwinPlaces } from "./listNameFacts.ts";
import { readJobs, type Job } from "./workFiles.ts";

// A file-name log writes no prompt for a long file. Then no folder exists.
function listPromptNames(promptsFolder: string): string[] {
    if (!existsSync(promptsFolder))
        return [];
    return readdirSync(promptsFolder);
}

export function findPromptPath(repoFolder: string, filePath: string): string | undefined {
    const promptsFolder = getPromptsFolder(readDebtPaths(repoFolder).repoRoot);
    const firstLine = `Fix the style debt of one file: ${filePath}`;
    const promptPaths: string[] = [];
    for (const promptName of listPromptNames(promptsFolder)) {
        const promptPath = join(promptsFolder, promptName);
        const isPromptOfFile = readFileSync(promptPath, "utf8").split("\n")[0] === firstLine;
        if (isPromptOfFile)
            promptPaths.push(promptPath);
    }
    if (promptPaths.length > 1)
        throw new Error(`${promptPaths.length} prompt files name ${filePath}. There must be 1 or 0.`);
    return promptPaths[0];
}

function removePromptLine(template: string): string {
    const keptLines: string[] = [];
    for (const line of template.split("\n")) {
        if (!line.includes("{promptFile}"))
            keptLines.push(line);
    }
    return keptLines.join("\n");
}

function listRefusedLines(repoFolder: string, filePath: string): string[] {
    return readRefusedPicks(repoFolder)[filePath] ?? [];
}

// A rename by hand has the refused lines in its own prompt file.
function addRefusedPickText(repoFolder: string, job: Job, instructions: string): string {
    const isPickJob = [WorkType.FileName, WorkType.SameFunctionName, WorkType.FunctionName].includes(job.workType);
    if (!isPickJob)
        return instructions;
    const refusedLines = listRefusedLines(repoFolder, job.filePath);
    if (refusedLines.length === 0)
        return instructions;
    const textLines = [instructions, "The program refused these picks before. Pick another name:", ...refusedLines];
    return textLines.join("\n");
}

// A function name job has all facts in its text, so the helper reads no other file.
export function buildNameFields(repoFolder: string, job: Job): Record<string, string> {
    const isFunctionJob = [WorkType.SameFunctionName, WorkType.FunctionName].includes(job.workType);
    if (!isFunctionJob)
        return {};
    const rules: { FUNCTION_VERBS: string[] } = require("../../debt-ratchet/eslint.config.js");
    // a one-file scan finds no twin, so the twin places come from the job lines
    const places = job.workType === WorkType.SameFunctionName ? listTwinPlaces(job.filePath, job.lines) : undefined;
    const nameFacts = listNameFacts(repoFolder, job.filePath, places).join("\n");
    const checkNameProgram = join(import.meta.dirname, "../../skills/clear-debt-ratchet/validateProposedName.ts");
    return { nameFacts, functionVerbs: rules.FUNCTION_VERBS.join(", "), checkNameProgram };
}

// Each failure keeps an equal share: its error is at the end of its block.
export function trimFailureOutput(output: string): string {
    // The walker prints at most 25000 bytes inline. The rest of the job text needs a part.
    const limitBytes = 15000;
    if (Buffer.byteLength(output) <= limitBytes)
        return output;
    const shortLines = output.replace(/^(.{200}).+$/gm, "$1 [line cut]");
    if (Buffer.byteLength(shortLines) <= limitBytes)
        return shortLines;
    // A block starts at a unittest or pytest heading, or after a bun "(fail)" line.
    const blocks = shortLines.split(/(?=^={20,}$|^_{3,} |^=+ short test summary)|(?<=^\(fail\) .*\n)/m);
    const shareBytes = Math.floor(limitBytes / blocks.length);
    const trimmedBlocks: string[] = [];
    for (const block of blocks)
        trimmedBlocks.push(trimBlockStart(block, shareBytes));
    return trimmedBlocks.join("");
}

function trimBlockStart(block: string, shareBytes: number): string {
    const bytes = Buffer.from(block);
    const cutBytes = bytes.length - shareBytes;
    if (cutBytes <= 0)
        return block;
    return `[... ${cutBytes} bytes cut ...]\n${bytes.subarray(-shareBytes).toString()}`;
}

// The block that prints the job text has a limit of 120 seconds.
export function buildFailureFields(repoFolder: string, job: Job, timeoutMs: number = 100000): Record<string, string> {
    if (job.workType !== WorkType.FailingTest)
        return {};
    return { failureOutput: trimFailureOutput(readTestFileOutput(repoFolder, job.filePath, timeoutMs)) };
}

function buildWorkInstructions(repoFolder: string, job: Job): string {
    const template = readFileSync(join(import.meta.dirname, "..", "prompts", `${job.workType}.md`), "utf8");
    // const fields: Record<string, string> = { repoFolder, filePath: job.filePath, workLines: job.lines.join("\n") };
    const fields: Record<string, string> = { ...buildNameFields(repoFolder, job), ...buildFailureFields(repoFolder, job), repoFolder, filePath: job.filePath, workLines: job.lines.join("\n") };
    fields.refusedLines = listRefusedLines(repoFolder, job.filePath).join("\n");
    // A long file has no prompt file: it gets the split words.
    if (job.workType === WorkType.LongFile) {
        // fields.splitInstructions = buildSplitJobLines(job.filePath, String(readDebtPaths(repoFolder).maxFileLines)).join("\n");
        fields.splitInstructions = buildWalkerSplitJobLines(job.filePath, String(readDebtPaths(repoFolder).maxFileLines)).join("\n");
        return fillTemplate(template, fields);
    }
    const promptPath = findPromptPath(repoFolder, job.filePath);
    if (promptPath === undefined)
        return fillTemplate(removePromptLine(template), fields);
    fields.promptFile = promptPath;
    return fillTemplate(template, fields);
}

function main(): void {
    const [repoFolder, walkName] = process.argv.slice(2);
    if (walkName === undefined)
        throw new Error("Usage: bun printWorkInstructions.ts <repoFolder> <walkName>");
    for (const job of readJobs(repoFolder)) {
        if (job.walkName === walkName) {
            // console.log(buildWorkInstructions(repoFolder, job));
            console.log(addRefusedPickText(repoFolder, job, buildWorkInstructions(repoFolder, job)));
            return;
        }
    }
    throw new Error(`No job for the walk ${walkName}`);
}

if (import.meta.main)
    main();
