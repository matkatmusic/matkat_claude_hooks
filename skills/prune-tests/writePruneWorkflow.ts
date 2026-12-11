// Writes the filled prune workflow into the output folder of the run.
import { readFileSync, writeFileSync } from "node:fs";
import type { TestChunk } from "./listTestChunks.ts";

export interface PruneWorkflowValues {
    chunks: TestChunk[];
    maxAgents: number;
    verdictsFolder: string;
    repoRoot: string;
}

export function readPruneTemplate(): string {
    return readFileSync(`${import.meta.dirname}/pruneTests.workflow.js`, "utf8");
}

export function buildPruneWorkflow(templateText: string, values: PruneWorkflowValues): string {
    const valuesByPlaceholder: Record<string, unknown> = { __CHUNKS__: values.chunks, __MAX_AGENTS__: values.maxAgents, __VERDICTS_FOLDER__: values.verdictsFolder, __REPO_ROOT__: values.repoRoot };
    function formatPlaceholderValue(placeholder: string): string {
        const hasValue = placeholder in valuesByPlaceholder;
        if (!hasValue)
            throw new Error(`The workflow template has a placeholder with no value: ${placeholder}`);
        return JSON.stringify(valuesByPlaceholder[placeholder]);
    }
    // One pass: a filled value is never read again, and `$&` in a title stays text.
    return templateText.replace(/__[A-Z_]+__/g, formatPlaceholderValue);
}

export function writePruneWorkflow(outputFolder: string, values: PruneWorkflowValues): string {
    const scriptPath = `${outputFolder}/pruneTests.workflow.js`;
    writeFileSync(scriptPath, buildPruneWorkflow(readPruneTemplate(), values));
    return scriptPath;
}
