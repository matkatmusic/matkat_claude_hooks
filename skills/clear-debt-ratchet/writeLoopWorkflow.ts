// Writes the filled loop workflow into the project.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
// import { getAnswersFolder, getLeftForYouPath, getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { getAnswersFolder, getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
// import { getMaxLapCount } from "./lapAction.ts";
import { buildRenameWordLines } from "./buildRenameJobLines.ts";
import { buildSplitJobLines } from "./buildSplitJobLines.ts";

export interface LoopWorkflowValues {
    maxHelpers: number;
    filesPerAgent: number;
    skillFolder: string;
    repoRoot: string;
    // onlyPhase?: string;
}

export function buildLoopWorkflow(templateText: string, values: LoopWorkflowValues): string {
    // Turned off, the sketch has no lap limit: __MAX_LAP_COUNT__: getMaxLapCount(),
    // const valuesByPlaceholder: Record<string, unknown> = { __MAX_HELPERS__: values.maxHelpers, __FILES_PER_AGENT__: values.filesPerAgent, __SKILL_FOLDER__: values.skillFolder, __REPO_ROOT__: values.repoRoot, __ANSWERS_FOLDER__: getAnswersFolder(values.repoRoot), __LEFT_FOR_YOU_PATH__: getLeftForYouPath(values.repoRoot), __ONLY_PHASE__: values.onlyPhase ?? "" };
    // const valuesByPlaceholder: Record<string, unknown> = { __MAX_HELPERS__: values.maxHelpers, __FILES_PER_AGENT__: values.filesPerAgent, __SKILL_FOLDER__: values.skillFolder, __REPO_ROOT__: values.repoRoot, __ANSWERS_FOLDER__: getAnswersFolder(values.repoRoot), __LEFT_FOR_YOU_PATH__: getLeftForYouPath(values.repoRoot) };
    // const valuesByPlaceholder: Record<string, unknown> = { __MAX_HELPERS__: values.maxHelpers, __FILES_PER_AGENT__: values.filesPerAgent, __SKILL_FOLDER__: values.skillFolder, __REPO_ROOT__: values.repoRoot, __ANSWERS_FOLDER__: getAnswersFolder(values.repoRoot) };
    const splitJobLines = { typescript: buildSplitJobLines("{path}.ts", "{maxFileLines}"), python: buildSplitJobLines("{path}.py", "{maxFileLines}") };
    // const valuesByPlaceholder: Record<string, unknown> = { __MAX_HELPERS__: values.maxHelpers, __FILES_PER_AGENT__: values.filesPerAgent, __SKILL_FOLDER__: values.skillFolder, __REPO_ROOT__: values.repoRoot, __ANSWERS_FOLDER__: getAnswersFolder(values.repoRoot), __SPLIT_JOB_LINES__: splitJobLines };
    const valuesByPlaceholder: Record<string, unknown> = { __MAX_HELPERS__: values.maxHelpers, __FILES_PER_AGENT__: values.filesPerAgent, __SKILL_FOLDER__: values.skillFolder, __REPO_ROOT__: values.repoRoot, __ANSWERS_FOLDER__: getAnswersFolder(values.repoRoot), __SPLIT_JOB_LINES__: splitJobLines, __RENAME_WORD_LINES__: buildRenameWordLines(values.skillFolder, values.repoRoot) };
    function formatPlaceholderValue(placeholder: string): string {
        const hasValue = placeholder in valuesByPlaceholder;
        if (!hasValue)
            throw new Error(`The workflow template has a placeholder with no value: ${placeholder}`);
        return JSON.stringify(valuesByPlaceholder[placeholder]);
    }
    // One pass with a function: a filled value is never read again, and `$&` in a path stays text.
    return templateText.replace(/__[A-Z_]+__/g, formatPlaceholderValue);
}

// Three template parts, because a workflow script cannot import. The first holds `meta`; the last holds `return`.
export function readLoopTemplate(): string {
    // return readFileSync(`${import.meta.dirname}/clearDebtLoop.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopRename.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopSteps.workflow.js`, "utf8");
    // return readFileSync(`${import.meta.dirname}/clearDebtLoop.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopJobs.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopRename.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopTestPhase.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopSketch.workflow.js`, "utf8");
    // return readFileSync(`${import.meta.dirname}/clearDebtLoop.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopJobs.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopRename.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopPlaces.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopTestPhase.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopSketch.workflow.js`, "utf8");
    return readFileSync(`${import.meta.dirname}/clearDebtLoop.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopPrograms.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopJobs.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopRename.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopPlaces.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopTestAgent.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopTestPhase.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopSketch.workflow.js`, "utf8");
}

// export function writeLoopWorkflowCopy(maxHelpers: number, filesPerAgent: number, projectTop: string, onlyPhase?: string): string {
export function writeLoopWorkflowCopy(maxHelpers: number, filesPerAgent: number, projectTop: string): string {
    const template = readLoopTemplate();
    const scriptPath = getLoopWorkflowCopyPath(projectTop);
    mkdirSync(dirname(scriptPath), { recursive: true });
    // writeFileSync(scriptPath, buildLoopWorkflow(template, { maxHelpers, filesPerAgent, skillFolder: import.meta.dirname, repoRoot: projectTop, onlyPhase }));
    writeFileSync(scriptPath, buildLoopWorkflow(template, { maxHelpers, filesPerAgent, skillFolder: import.meta.dirname, repoRoot: projectTop }));
    return scriptPath;
}
