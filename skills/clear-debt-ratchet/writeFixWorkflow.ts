#!/usr/bin/env bun
// Writes the filled fix workflow and one prompt file per fix file into the project.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { addGitignoreLine, getFixWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { readDebtOrder, readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { writePromptFiles } from "./writePromptFiles.ts";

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

export function writeFixWorkflowCopy(maxHelpers: number, filesPerAgent: number, projectTop: string, logPath: string, fixFiles: string[], isTestFormOnly = false): { scriptPath: string; fixFileCount: number; fixJobCount: number } {
    const template = readFileSync(`${import.meta.dirname}/clearDebtFixFiles.workflow.js`, "utf8");
    const log: DebtLog = JSON.parse(readFileSync(logPath, "utf8"));
    // A fix helper edits only its own files, so it cannot do a new file name.
    if (log.isFileNameLayer)
        // throw new Error(`The debt log holds only file names. Run renameDebtFiles.ts, then run debtRatchetReport.ts again.`);
        throw new Error("The debt log holds only file names. Run renameDebtFiles.ts, then run debtRatchetReport.ts again.");
    addGitignoreLine(projectTop);
    // const fixJobs = writePromptFiles(projectTop, log, fixFiles);
    const fixJobs = writePromptFiles(projectTop, log, fixFiles, undefined, isTestFormOnly);
    const filledWorkflow = buildFixWorkflow(template, { fixJobs, maxHelpers, filesPerAgent });
    const scriptPath = getFixWorkflowCopyPath(projectTop);
    const copyFolder = dirname(scriptPath);
    mkdirSync(copyFolder, { recursive: true });
    writeFileSync(scriptPath, filledWorkflow);
    return { scriptPath, fixFileCount: fixFiles.length, fixJobCount: fixJobs.length };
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
