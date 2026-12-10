// Writes the filled exported value workflow and one prompt file per job into the project.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { loadEslintRules } from "./buildFixPrompt.ts";
import type { ExportedValueJob } from "./exportedValueJobs.ts";
import { getExportedValueWorkflowCopyPath, getPromptsFolder } from "./fixWorkflowFolder.ts";
import { formatExportedValuePrompt } from "./formatExportedValuePrompt.ts";

// Each job of a batch is the source path and the prompt path.
export type ValueBatch = [string, string][];

export function buildExportedValueWorkflow(templateText: string, batches: ValueBatch[], maxHelpers: number): string {
    const valuesByPlaceholder: Record<string, unknown> = { __VALUE_BATCHES__: batches, __MAX_HELPERS__: maxHelpers };
    function formatPlaceholderValue(placeholder: string): string {
        const hasValue = placeholder in valuesByPlaceholder;
        if (!hasValue)
            throw new Error(`The workflow template has a placeholder with no value: ${placeholder}`);
        return JSON.stringify(valuesByPlaceholder[placeholder]);
    }
    // One pass with a function: a filled value is never read again, and `$&` in a path stays text.
    return templateText.replace(/__[A-Z_]+__/g, formatPlaceholderValue);
}

// The job number runs across all batches, so two equal base names get two files.
function writeValuePromptFiles(promptsFolder: string, batches: ExportedValueJob[][], verbs: string[]): ValueBatch[] {
    const valueBatches: ValueBatch[] = [];
    let jobNumber = 0;
    for (const batch of batches) {
        const valueBatch: ValueBatch = [];
        for (const job of batch) {
            jobNumber = jobNumber + 1;
            const promptPath = `${promptsFolder}/value-${jobNumber}-${basename(job.sourcePath)}.md`;
            writeFileSync(promptPath, formatExportedValuePrompt(job, verbs));
            valueBatch.push([job.sourcePath, promptPath]);
        }
        valueBatches.push(valueBatch);
    }
    return valueBatches;
}

export function writeExportedValueWorkflowCopy(maxHelpers: number, projectTop: string, batches: ExportedValueJob[][]): { scriptPath: string; jobCount: number } {
    const template = readFileSync(`${import.meta.dirname}/clearDebtExportedValues.workflow.js`, "utf8");
    const promptsFolder = getPromptsFolder(projectTop);
    // writePromptFiles emptied the folder in the same lap.
    mkdirSync(promptsFolder, { recursive: true });
    const valueBatches = writeValuePromptFiles(promptsFolder, batches, loadEslintRules().FUNCTION_VERBS);
    const scriptPath = getExportedValueWorkflowCopyPath(projectTop);
    writeFileSync(scriptPath, buildExportedValueWorkflow(template, valueBatches, maxHelpers));
    return { scriptPath, jobCount: valueBatches.flat().length };
}
