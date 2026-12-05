#!/usr/bin/env bun
// Writes a filled copy of the fix workflow into the session working folder, because the Workflow tool reads no other folder.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
// import { resolve } from "node:path";
import { dirname, resolve } from "node:path";
import { readDebtOrder } from "./orderDebtFixes.ts";

export interface FixWorkflowValues {
    logPath: string;
    fixFiles: string[];
    maxHelpers: number;
    eslintProgramPath: string;
    eslintConfigPath: string;
}

function listValuesByPlaceholder(values: FixWorkflowValues): Record<string, unknown> {
    return {
        __LOG_PATH__: values.logPath,
        __FIX_FILES__: values.fixFiles,
        __MAX_HELPERS__: values.maxHelpers,
        __ESLINT_PROGRAM_PATH__: values.eslintProgramPath,
        __ESLINT_CONFIG_PATH__: values.eslintConfigPath,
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

export function getFixWorkflowCopyPath(workingFolder: string): string {
    return `${workingFolder}/.claude_hooks/clear-debt-ratchet/clearDebtFixFiles.workflow.js`;
}

export function writeFixWorkflowCopy(maxHelpers: number, workingFolder: string, logPath: string, fixFiles: string[]): { scriptPath: string; fixFileCount: number } {
    const template = readFileSync(`${import.meta.dirname}/clearDebtFixFiles.workflow.js`, "utf8");
    const filledWorkflow = buildFixWorkflow(template, {
        logPath,
        fixFiles,
        maxHelpers,
        eslintProgramPath: resolve(import.meta.dirname, "../../node_modules/.bin/eslint"),
        eslintConfigPath: resolve(import.meta.dirname, "../../debt-ratchet/eslint.config.js"),
    });
    const scriptPath = getFixWorkflowCopyPath(workingFolder);
    const copyFolder = dirname(scriptPath);
    mkdirSync(copyFolder, { recursive: true });
    writeFileSync(`${copyFolder}/.gitignore`, "*\n");
    writeFileSync(scriptPath, filledWorkflow);
    return { scriptPath, fixFileCount: fixFiles.length };
}

function main(): void {
    const maxHelpersText = String(process.argv[2]);
    const positiveWholeNumber = /^[1-9]\d*$/;
    const isPositiveWholeNumber = positiveWholeNumber.test(maxHelpersText);
    if (!isPositiveWholeNumber)
        throw new Error(`writeFixWorkflow.ts needs the max number of helpers, 1 or more, got: ${maxHelpersText}`);
    // console.log(JSON.stringify(writeFixWorkflowCopy(Number(maxHelpersText))));
    const { logPath, fixFiles } = readDebtOrder();
    console.log(JSON.stringify(writeFixWorkflowCopy(Number(maxHelpersText), process.cwd(), logPath, fixFiles)));
}

if (import.meta.main)
    main();
