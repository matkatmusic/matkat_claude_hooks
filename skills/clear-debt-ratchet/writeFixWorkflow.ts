#!/usr/bin/env bun
// Writes the filled fix workflow and one prompt file per fix file into the project.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { addGitignoreLine, getFixWorkflowCopyPath, getPromptsFolder } from "./fixWorkflowFolder.ts";
import { readDebtOrder, readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPrompt.ts";
import { listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

export interface FixWorkflowValues {
    // Each job is the source path and the prompt path.
    fixJobs: [string, string][];
    maxHelpers: number;
    filesPerAgent: number;
}

function listValuesByPlaceholder(values: FixWorkflowValues): Record<string, unknown> {
    return {
        __FIX_JOBS__: values.fixJobs,
        __MAX_HELPERS__: values.maxHelpers,
        __FILES_PER_AGENT__: values.filesPerAgent,
    };
}

export function buildFixWorkflow(templateText: string, values: FixWorkflowValues): string {
    const valuesByPlaceholder = listValuesByPlaceholder(values);
    function formatPlaceholderValue(placeholder: string): string {
        const hasValue = placeholder in valuesByPlaceholder;
        if (!hasValue)
            throw new Error(`The workflow template has a placeholder with no value: ${placeholder}`);
        return JSON.stringify(valuesByPlaceholder[placeholder]);
    }
    // One pass with a function: a filled value is never read again, and `$&` in a path stays text.
    return templateText.replace(/__[A-Z_]+__/g, formatPlaceholderValue);
}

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

function writePromptFiles(projectTop: string, log: DebtLog, fixFiles: string[]): [string, string][] {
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


export function writeFixWorkflowCopy(maxHelpers: number, filesPerAgent: number, projectTop: string, logPath: string, fixFiles: string[]): { scriptPath: string; fixFileCount: number } {
    const template = readFileSync(`${import.meta.dirname}/clearDebtFixFiles.workflow.js`, "utf8");
    const log: DebtLog = JSON.parse(readFileSync(logPath, "utf8"));
    // A fix helper edits only its own files, so it cannot do a new file name.
    if (log.isFileNameLayer)
        throw new Error(`The debt log holds only file names. Run renameDebtFiles.ts, then run debtRatchetReport.ts again.`);
    addGitignoreLine(projectTop);
    const fixJobs = writePromptFiles(projectTop, log, fixFiles);
    const filledWorkflow = buildFixWorkflow(template, { fixJobs, maxHelpers, filesPerAgent });
    const scriptPath = getFixWorkflowCopyPath(projectTop);
    const copyFolder = dirname(scriptPath);
    mkdirSync(copyFolder, { recursive: true });
    writeFileSync(scriptPath, filledWorkflow);
    return { scriptPath, fixFileCount: fixFiles.length };
}

function main(): void {
    const maxHelpersText = String(process.argv[2]);
    const positiveWholeNumber = /^[1-9]\d*$/;
    const isPositiveWholeNumber = positiveWholeNumber.test(maxHelpersText);
    if (!isPositiveWholeNumber)
        throw new Error(`writeFixWorkflow.ts needs the max number of helpers, 1 or more, got: ${maxHelpersText}`);
    const filesPerAgentText = process.argv[3] ?? "1";
    const isPositiveFileCount = positiveWholeNumber.test(filesPerAgentText);
    if (!isPositiveFileCount)
        throw new Error(`writeFixWorkflow.ts needs the number of files per agent, 1 or more, got: ${filesPerAgentText}`);
    const { logPath, fixFiles } = readDebtOrder();
    const { repoRoot } = readDebtPaths(process.cwd());
    console.log(JSON.stringify(writeFixWorkflowCopy(Number(maxHelpersText), Number(filesPerAgentText), repoRoot, logPath, fixFiles)));
}

if (import.meta.main)
    main();
