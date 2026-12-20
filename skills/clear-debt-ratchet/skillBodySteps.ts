// The numbered steps of the /clear-debt-ratchet skill body.
import { resolve } from "node:path";
// import type { DebtPhase } from "./debtPhases.ts";
import { buildSplitJobLines } from "./buildSplitJobLines.ts";
import { formatWorkflowStep } from "./formatWorkflowStep.ts";
import { getFixWorkflowCopyPath, getPromptsFolder } from "./fixWorkflowFolder.ts";
import { writeFixWorkflowCopy } from "./writeFixWorkflow.ts";

export interface SkillBodySettings {
    maxHelpers: number;
    filesPerAgent: number;
    projectTop: string;
    workingFolder: string;
    logPath: string;
    maxFileLines: number;
    // onlyPhase?: DebtPhase;
}

function getReportCommand(): string {
    return `bun "${resolve(import.meta.dirname, "../../debt-ratchet/debtRatchetReport.ts")}"`;
}

function formatSplitJob(path: string, maxFileLines: number): string {
    return buildSplitJobLines(path, String(maxFileLines)).join("\n");
}

// Turned off: the words are in buildSplitJobLines.ts now.
// function formatSplitJob(path: string, maxFileLines: number): string {
//     return `Job for \`${path}\`:
// - Split \`${path}\` into files that each have fewer than ${maxFileLines} lines.
// - Update every import of the moved code. Find the imports with \`rg\`.
// - Move or split the tests so that each new file has a test file.
// - Do not run tests.
// - Do not commit and do not stage.`;
// }

function formatSplitJobsStep(settings: SkillBodySettings, absoluteSplitFiles: string[]): string {
    const jobs: string[] = [];
    for (const path of absoluteSplitFiles)
        jobs.push(formatSplitJob(path, settings.maxFileLines));
    return `Split the files. Use one helper for each job below. Do not run more than ${settings.maxHelpers} helpers at the same time. When a helper finishes, start the next one.

${jobs.join("\n\n")}`;
}

function formatSplitReportStep(): string {
    return `Write the debt log again, because the splits make new files:
\`\`\`bash
${getReportCommand()}
\`\`\``;
}

function formatWriteCopyStep(settings: SkillBodySettings): string {
    // steps.push(`Write the workflow copy. Run this command in the folder \`${workingFolder}\`. It writes the copy into that folder.
    return `Write the workflow copy. Run this command in the folder \`${settings.workingFolder}\`. It writes the copy into the project folder \`${settings.projectTop}\`.
\`\`\`bash
bun "${import.meta.dirname}/writeFixWorkflow.ts" ${settings.maxHelpers} ${settings.filesPerAgent}
\`\`\``;
}

function listSplitSteps(settings: SkillBodySettings, absoluteSplitFiles: string[]): string[] {
    const promptsFolder = getPromptsFolder(settings.projectTop);
    const copyPath = getFixWorkflowCopyPath(settings.projectTop);
    return [
        formatSplitJobsStep(settings, absoluteSplitFiles),
        formatSplitReportStep(),
        formatWriteCopyStep(settings),
        formatWorkflowStep(copyPath, settings.maxHelpers, settings.filesPerAgent, promptsFolder),
    ];
}

function formatFixStep(settings: SkillBodySettings, fixFiles: string[]): string {
    const promptsFolder = getPromptsFolder(settings.projectTop);
    const { scriptPath } = writeFixWorkflowCopy(settings.maxHelpers, settings.filesPerAgent, settings.projectTop, settings.logPath, fixFiles);
    return formatWorkflowStep(scriptPath, settings.maxHelpers, settings.filesPerAgent, promptsFolder);
}

function listFixOrSplitSteps(settings: SkillBodySettings, absoluteSplitFiles: string[], fixFiles: string[]): string[] {
    const hasSplitFiles = absoluteSplitFiles.length > 0;
    const hasFixFiles = fixFiles.length > 0;
    if (hasSplitFiles)
        return listSplitSteps(settings, absoluteSplitFiles);
    if (hasFixFiles)
        return [formatFixStep(settings, fixFiles)];
    return ["There is no file to fix. Go to the next step."];
}

function formatRenameExportsStep(): string {
    return `Rename the exported functions. First, list them:
\`\`\`bash
bun "${import.meta.dirname}/orderDebtFixes.ts" --renames
\`\`\`
Each entry has \`path\` and \`functionName\`. Use one helper for each entry, one helper at a time. Give each helper this job with the values of its entry:
- Rename the function \`functionName\` of the file \`path\` to start with a verb from \`FUNCTION_VERBS\`.
- Update every import. Find the imports with \`rg\`.
- Run the full test suite. Fix the failures that the rename caused.
- Do not commit and do not stage.`;
}

function formatFinalReportStep(): string {
    return `Write the debt log one more time. Tell the user the new total and the files that still have debt.
\`\`\`bash
${getReportCommand()}
\`\`\``;
}

export function listWorkflowSteps(settings: SkillBodySettings, absoluteSplitFiles: string[], fixFiles: string[]): string[] {
    const steps = listFixOrSplitSteps(settings, absoluteSplitFiles, fixFiles);
    steps.push(formatRenameExportsStep());
    steps.push(formatFinalReportStep());
    return steps;
}

export function listNumberedSteps(steps: string[]): string[] {
    const numberedSteps: string[] = [];
    for (let index = 0; index < steps.length; index++)
        numberedSteps.push(`### Step ${index + 1}\n${steps[index]}`);
    return numberedSteps;
}
