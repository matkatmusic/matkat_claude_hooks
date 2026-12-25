import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { isPythonTestFile } from "../../debt-ratchet/debtPythonTestFile.ts";
import type { ExportedValue } from "./exportedValues.ts";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
import type { DebtKind } from "./debtKinds.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";
import { readPythonFacts } from "./pythonFacts.ts";
import { listRunnerLinesByPath } from "./pythonRunners.ts";
import { listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";
// import { collectJobFacts } from "./testFormFacts.ts";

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

function isPythonTraceNeeded(sourcePath: string, detail: DebtLog["details"][string]): boolean {
    const isPythonName = sourcePath.endsWith(".py");
    if (!isPythonName)
        return false;
    const hasMessages = (detail.eslintMessages ?? []).length > 0;
    const isNeeded = detail.missingTest || hasMessages;
    return isNeeded;
}

// A test file gets no value job: a value function there breaks the test file rule.
function listValuesToFix(sourcePath: string, values: ExportedValue[]): ExportedValue[] {
    const isTestFile = isPythonTestFile(sourcePath);
    return isTestFile ? [] : values;
}

function addPythonSourceFacts(factsByPath: Map<string, SourceFacts>, projectTop: string, log: DebtLog, fixFiles: string[]): void {
    const pythonPaths: string[] = [];
    for (const logKey of fixFiles) {
        const sourcePath = resolve(projectTop, logKey);
        const isNeeded = isPythonTraceNeeded(sourcePath, log.details[logKey]);
        if (isNeeded)
            pythonPaths.push(sourcePath);
    }
    const hasPythonPaths = pythonPaths.length > 0;
    if (!hasPythonPaths)
        return;
    // A file that does not parse has no entry.
    for (const [sourcePath, facts] of Object.entries(readPythonFacts(pythonPaths)))
        // factsByPath.set(sourcePath, { exportedNames: facts.functionNames, untestable: [], hasBlockedInitializer: facts.hasImportWork, exportedValues: [] });
        factsByPath.set(sourcePath, { exportedNames: facts.functionNames, untestable: [], hasBlockedInitializer: facts.hasImportWork, exportedValues: listValuesToFix(sourcePath, facts.exportedValues) });
}

// One TypeScript program for all files, because building it is the slow part.
export function collectSourceFacts(projectTop: string, log: DebtLog, fixFiles: string[]): Map<string, SourceFacts> {
    const tracedPaths = listTracedPaths(projectTop, log, fixFiles);
    const factsByPath = new Map<string, SourceFacts>();
    addPythonSourceFacts(factsByPath, projectTop, log, fixFiles);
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
            // throw new Error(`The debt log names a file that does not exist: ${sourcePath}. Run debtRatchetReport.ts again.`);
            throw new Error(`The file does not exist: ${sourcePath}. The debt log or the lost-test list names it.`);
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

// function writePromptFile(promptsFolder: string, jobNumber: number, facts: FixFacts): [string, string] {
function writePromptFile(promptsFolder: string, jobNumber: number, facts: FixFacts, runnerLines: string[]): [string, string] {
    const promptPath = getPromptPath(promptsFolder, jobNumber, facts.sourcePath);
    // writeFileSync(promptPath, formatFixPrompt(facts));
    writeFileSync(promptPath, [formatFixPrompt(facts), ...runnerLines].join("\n"));
    return [facts.sourcePath, promptPath];
}

function getPromptFacts(projectTop: string, log: DebtLog, logKey: string, factsByPath: Map<string, SourceFacts>, kind: DebtKind | undefined, asksForPicks: boolean, typesFlag: string): FixFacts {
    const sourcePath = resolve(projectTop, logKey);
    // const facts = collectFixFacts(sourcePath, projectTop, log.details[logKey], factsByPath.get(sourcePath), log.exportedFunctionsToRename ?? []);
    // const facts = collectFixFacts(sourcePath, projectTop, log.details[logKey], factsByPath.get(sourcePath), log.exportedFunctionsToRename ?? [], kind);
    const facts = { ...collectFixFacts(sourcePath, projectTop, log.details[logKey], factsByPath.get(sourcePath), log.exportedFunctionsToRename ?? [], kind), asksForPicks };
    facts.checkCommand += typesFlag;
    return facts;
}

// export function writePromptFiles(projectTop: string, log: DebtLog, fixFiles: string[]): [string, string][] {
// export function writePromptFiles(projectTop: string, log: DebtLog, fixFiles: string[], runnerLinesByPath = listRunnerLinesByPath(projectTop, fixFiles), kind?: DebtKind, lostTestFiles: string[] = []): [string, string][] {
export function writePromptFiles(projectTop: string, log: DebtLog, fixFiles: string[], runnerLinesByPath = listRunnerLinesByPath(projectTop, fixFiles), kind?: DebtKind, lostTestFiles: string[] = [], asksForPicks = false, workTypes: string[] = []): [string, string][] {
    const typesFlag = workTypes.length > 0 ? ` --types ${workTypes.join(",")}` : "";
    const promptsFolder = createEmptyPromptsFolder(projectTop);
    validateSourceFilesExist(projectTop, fixFiles);
    const factsByPath = collectSourceFacts(projectTop, log, fixFiles);
    const fixJobs: [string, string][] = [];
    for (const logKey of fixFiles) {
        const facts = getPromptFacts(projectTop, log, logKey, factsByPath, kind, asksForPicks, typesFlag);
        const hasLocalWork = containsLocalWork(facts) || lostTestFiles.includes(logKey);
        if (!hasLocalWork)
            continue;
        // fixJobs.push(writePromptFile(promptsFolder, fixJobs.length + 1, facts));
        fixJobs.push(writePromptFile(promptsFolder, fixJobs.length + 1, facts, runnerLinesByPath[facts.sourcePath] ?? []));
    }
    return fixJobs;
}
