import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPrompt.ts";
import { listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

function getPromptPath(promptsFolder: string, jobNumber: number, sourcePath: string): string {
    const promptPath = `${promptsFolder}/${jobNumber}-${basename(sourcePath)}.md`;
    const hasDoubleQuote = promptPath.includes(`"`);
    if (hasDoubleQuote)
        throw new Error(`The read-file skill cannot take a path with a double quote: ${promptPath}`);
    return promptPath;
}

// A .ts file needs facts when it lacks a test or has debt on an exported value.
function isTraceNeeded(sourcePath: string, detail: DebtLog["details"][string]): boolean {
    const isTsName = sourcePath.endsWith(".ts");
    const isDeclarationName = sourcePath.endsWith(".d.ts");
    const isTsFile = isTsName && !isDeclarationName;
    if (!isTsFile)
        return false;
    // let hasVerbMessage = false;
    // for (const entry of detail.eslintMessages ?? []) {
    //     const isVerbMessage = entry.message.startsWith("Function names need a verb");
    //     if (isVerbMessage)
    //         hasVerbMessage = true;
    // }
    // const isNeeded = detail.missingTest || hasVerbMessage;
    const hasMessages = (detail.eslintMessages ?? []).length > 0;
    const isNeeded = detail.missingTest || hasMessages;
    return isNeeded;
}

function listTracedPaths(projectTop: string, log: DebtLog, fixFiles: string[]): string[] {
    const tracedPaths: string[] = [];
    for (const logKey of fixFiles) {
        const sourcePath = resolve(projectTop, logKey);
        const isTraced = isTraceNeeded(sourcePath, log.details[logKey]);
        if (isTraced)
            tracedPaths.push(sourcePath);
    }
    return tracedPaths;
}

// One TypeScript program for all files, because building it is the slow part.
export function collectSourceFacts(projectTop: string, log: DebtLog, fixFiles: string[]): Map<string, SourceFacts> {
    const tracedPaths = listTracedPaths(projectTop, log, fixFiles);
    const factsByPath = new Map<string, SourceFacts>();
    const hasTracedPaths = tracedPaths.length > 0;
    if (!hasTracedPaths)
        return factsByPath;
    const source = loadSourceProgram(tracedPaths);
    for (const sourcePath of tracedPaths)
        factsByPath.set(sourcePath, listSourceFacts(source, sourcePath));
    return factsByPath;
}

function createEmptyPromptsFolder(projectTop: string): string {
    const promptsFolder = getPromptsFolder(projectTop);
    // Prompt files of a run that stopped early must not stay.
    rmSync(promptsFolder, { recursive: true, force: true });
    mkdirSync(promptsFolder, { recursive: true });
    return promptsFolder;
}

function validateSourceFilesExist(projectTop: string, fixFiles: string[]): void {
    for (const logKey of fixFiles) {
        const sourcePath = resolve(projectTop, logKey);
        const sourceExists = existsSync(sourcePath);
        if (!sourceExists)
            throw new Error(`The debt log names a file that does not exist: ${sourcePath}. Run debtRatchetReport.ts again.`);
    }
}

// A flagged exported value is local work too, because the facts hold its message.
function containsLocalWork(facts: FixFacts): boolean {
    const hasMessages = facts.eslintMessages.length > 0;
    if (hasMessages)
        return true;
    const hasLongLines = facts.longLines.length > 0;
    if (hasLongLines)
        return true;
    if (facts.isNewTestFile)
        return true;
    return false;
}

function writePromptFile(promptsFolder: string, jobNumber: number, facts: FixFacts): [string, string] {
    const promptPath = getPromptPath(promptsFolder, jobNumber, facts.sourcePath);
    writeFileSync(promptPath, formatFixPrompt(facts));
    return [facts.sourcePath, promptPath];
}

export function writePromptFiles(projectTop: string, log: DebtLog, fixFiles: string[]): [string, string][] {
    const promptsFolder = createEmptyPromptsFolder(projectTop);
    validateSourceFilesExist(projectTop, fixFiles);
    const factsByPath = collectSourceFacts(projectTop, log, fixFiles);
    const fixJobs: [string, string][] = [];
    for (const logKey of fixFiles) {
        const sourcePath = resolve(projectTop, logKey);
        const facts = collectFixFacts(sourcePath, projectTop, log.details[logKey], factsByPath.get(sourcePath), log.exportedFunctionsToRename ?? []);
        const hasLocalWork = containsLocalWork(facts);
        if (!hasLocalWork)
            continue;
        fixJobs.push(writePromptFile(promptsFolder, fixJobs.length + 1, facts));
    }
    return fixJobs;
}
