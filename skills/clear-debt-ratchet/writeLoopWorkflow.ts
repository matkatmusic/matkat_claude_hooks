// Writes the filled loop workflow into the project.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { getMaxLapCount } from "./lapAction.ts";

export interface LoopWorkflowValues {
    maxHelpers: number;
    filesPerAgent: number;
    skillFolder: string;
    repoRoot: string;
}

export function buildLoopWorkflow(templateText: string, values: LoopWorkflowValues): string {
    const valuesByPlaceholder: Record<string, unknown> = { __MAX_HELPERS__: values.maxHelpers, __FILES_PER_AGENT__: values.filesPerAgent, __SKILL_FOLDER__: values.skillFolder, __REPO_ROOT__: values.repoRoot, __MAX_LAP_COUNT__: getMaxLapCount() };
    function formatPlaceholderValue(placeholder: string): string {
        const hasValue = placeholder in valuesByPlaceholder;
        if (!hasValue)
            throw new Error(`The workflow template has a placeholder with no value: ${placeholder}`);
        return JSON.stringify(valuesByPlaceholder[placeholder]);
    }
    // One pass with a function: a filled value is never read again, and `$&` in a path stays text.
    return templateText.replace(/__[A-Z_]+__/g, formatPlaceholderValue);
}

// The template is in three parts, so each file stays short. A workflow script cannot import.
// The first part holds `meta` and the last part holds the top level `return`.
export function readLoopTemplate(): string {
    // return readFileSync(`${import.meta.dirname}/clearDebtLoop.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopSteps.workflow.js`, "utf8");
    return readFileSync(`${import.meta.dirname}/clearDebtLoop.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopRename.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopSteps.workflow.js`, "utf8");
}

export function writeLoopWorkflowCopy(maxHelpers: number, filesPerAgent: number, projectTop: string): string {
    const template = readLoopTemplate();
    const scriptPath = getLoopWorkflowCopyPath(projectTop);
    mkdirSync(dirname(scriptPath), { recursive: true });
    writeFileSync(scriptPath, buildLoopWorkflow(template, { maxHelpers, filesPerAgent, skillFolder: import.meta.dirname, repoRoot: projectTop }));
    return scriptPath;
}
