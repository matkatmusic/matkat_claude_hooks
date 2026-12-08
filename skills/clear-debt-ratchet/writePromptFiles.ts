import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPrompt.ts";
import { listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

function getPromptPath(promptsFolder: string, jobNumber: number, sourcePath: string): string {
    const promptPath = `${promptsFolder}/${jobNumber}-${basename(sourcePath)}.md`;
    const hasDoubleQuote = promptPath.includes(`"`);
    if (hasDoubleQuote)
        throw new Error(`The read-file skill cannot take a path with a double quote: ${promptPath}`);
    return promptPath;
}

// Only a .ts file that needs a new test or a rename needs the function names.
function isTraceNeeded(sourcePath: string, detail: DebtLog["details"][string]): boolean {
    const isTsName = sourcePath.endsWith(".ts");
    const isDeclarationName = sourcePath.endsWith(".d.ts");
    const isTsFile = isTsName && !isDeclarationName;
    if (!isTsFile)
        return false;
    let hasVerbMessage = false;
    for (const entry of detail.eslintMessages ?? []) {
        const isVerbMessage = entry.message.startsWith("Function names need a verb");
        if (isVerbMessage)
            hasVerbMessage = true;
    }
    const isNeeded = detail.missingTest || hasVerbMessage;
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
function collectSourceFacts(projectTop: string, log: DebtLog, fixFiles: string[]): Map<string, SourceFacts> {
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

export function writePromptFiles(projectTop: string, log: DebtLog, fixFiles: string[]): [string, string][] {
    const promptsFolder = createEmptyPromptsFolder(projectTop);
    validateSourceFilesExist(projectTop, fixFiles);
    const factsByPath = collectSourceFacts(projectTop, log, fixFiles);
    const fixJobs: [string, string][] = [];
    for (const logKey of fixFiles) {
        const sourcePath = resolve(projectTop, logKey);
        const promptPath = getPromptPath(promptsFolder, fixJobs.length + 1, sourcePath);
        const facts = collectFixFacts(sourcePath, projectTop, log.details[logKey], factsByPath.get(sourcePath));
        writeFileSync(promptPath, formatFixPrompt(facts));
        fixJobs.push([sourcePath, promptPath]);
    }
    return fixJobs;
}
