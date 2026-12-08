#!/usr/bin/env bun
// Prints the whole /clear-debt-ratchet skill body from the debt log at invoke time.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { formatWorkflowStep } from "./formatWorkflowStep.ts";
import { orderDebtFixes, readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { addGitignoreLine, getFixWorkflowCopyPath, getPromptsFolder } from "./fixWorkflowFolder.ts";
import { writeFixWorkflowCopy } from "./writeFixWorkflow.ts";

interface SkillBodySettings {
    maxHelpers: number;
    filesPerAgent: number;
    projectTop: string;
    workingFolder: string;
    logPath: string;
    maxFileLines: number;
}

function getDefaultMaxHelpers(): number {
    return 4;
}

function getReportCommand(): string {
    return `bun "${resolve(import.meta.dirname, "../../debt-ratchet/debtRatchetReport.ts")}"`;
}

function formatFileNameIntro(fileCount: number): string {
    return `# clear-debt-ratchet
The debt log holds only file names that break the naming rule: ${fileCount} file(s). Start no workflow and no helper.
## Steps
`;
}

function formatFileNameSteps(workingFolder: string): string {
    return `### Step 1
Run this command in the folder \`${workingFolder}\`. It renames the files and changes the import text.
\`\`\`bash
bun "${import.meta.dirname}/renameDebtFiles.ts"
\`\`\`
The output can be long. Tell the user how many files got a new name. Show every line that starts with \`left for you:\`. If the command fails, show the error and stop.
### Step 2
Tell the user to run \`/debt-ratchet\` again. It then finds the other debt.
`;
}

function formatFileNameRules(): string {
    return `## Rules
- Do not commit and do not stage. The user commits.
`;
}

function formatFileNameBody(workingFolder: string, fileCount: number): string {
    return formatFileNameIntro(fileCount) + formatFileNameSteps(workingFolder) + formatFileNameRules();
}

function parseMaxHelpers(firstWord: string): number {
    const hasNoWord = firstWord === "";
    const maxHelpersText = hasNoWord ? String(getDefaultMaxHelpers()) : firstWord;
    const isPositiveWholeNumber = /^[1-9]\d*$/.test(maxHelpersText);
    if (!isPositiveWholeNumber)
        throw new Error(`The max number of helpers is a whole number of 1 or more, got: ${firstWord}`);
    return Number(maxHelpersText);
}

function parseFilesPerAgent(secondWord: string | undefined): number {
    const filesPerAgentText = secondWord ?? "1";
    const isPositiveFileCount = /^[1-9]\d*$/.test(filesPerAgentText);
    if (!isPositiveFileCount)
        throw new Error(`The number of files per agent is a whole number of 1 or more, got: ${secondWord}`);
    return Number(filesPerAgentText);
}

function parseCommandText(commandText: string): { maxHelpers: number; filesPerAgent: number } {
    const [firstWord, secondWord] = commandText.trim().split(/\s+/);
    const maxHelpers = parseMaxHelpers(firstWord);
    const filesPerAgent = parseFilesPerAgent(secondWord);
    return { maxHelpers, filesPerAgent };
}

function formatMissingLogBody(logPath: string): string {
    return `# clear-debt-ratchet

The debt log does not exist: \`${logPath}\`
Tell the user to run \`/debt-ratchet\` first. Then stop. Do nothing else.
`;
}

function listAbsoluteSplitFiles(splitFiles: string[], projectTop: string): string[] {
    const absoluteSplitFiles: string[] = [];
    for (const path of splitFiles)
        absoluteSplitFiles.push(resolve(projectTop, path));
    return absoluteSplitFiles;
}

function formatSplitJob(path: string, maxFileLines: number): string {
    return `Job for \`${path}\`:
- Split \`${path}\` into files that each have fewer than ${maxFileLines} lines.
- Update every import of the moved code. Find the imports with \`rg\`.
- Move or split the tests so that each new file has a test file.
- Do not run tests.
- Do not commit and do not stage.`;
}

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

function listWorkflowSteps(settings: SkillBodySettings, absoluteSplitFiles: string[], fixFiles: string[]): string[] {
    const steps = listFixOrSplitSteps(settings, absoluteSplitFiles, fixFiles);
    steps.push(formatRenameExportsStep());
    steps.push(formatFinalReportStep());
    return steps;
}

function listNumberedSteps(steps: string[]): string[] {
    const numberedSteps: string[] = [];
    for (let index = 0; index < steps.length; index++)
        numberedSteps.push(`### Step ${index + 1}\n${steps[index]}`);
    return numberedSteps;
}

function formatSplitList(absoluteSplitFiles: string[]): string {
    const splitList: string[] = [];
    for (const path of absoluteSplitFiles)
        splitList.push(`- \`${path}\``);
    return splitList.join("\n");
}

function formatSkillSettingsText(settings: SkillBodySettings, fixFileCount: number, absoluteSplitFiles: string[]): string {
    return `# clear-debt-ratchet

- Max helpers at the same time: ${settings.maxHelpers}
- Files for one helper: ${settings.filesPerAgent}
- Project folder: \`${settings.projectTop}\`
- Debt log: \`${settings.logPath}\`
- Max lines of a file: ${settings.maxFileLines}
- Files to fix: ${fixFileCount}
- Files to split first: ${absoluteSplitFiles.length}
${formatSplitList(absoluteSplitFiles)}
`;
}

function formatSkillStepsText(workingFolder: string, numberedSteps: string[]): string {
    return `
Run each command below in the folder \`${workingFolder}\`.

## Steps
${numberedSteps.join("\n\n")}

## Rules
- Give the user one status update after all helpers finish. Do not report each helper as it finishes.
- Do not commit. The user commits.
`;
}

function formatLogBody(settings: SkillBodySettings): string {
    const log: DebtLog = JSON.parse(readFileSync(settings.logPath, "utf8"));
    if (log.isFileNameLayer)
        return formatFileNameBody(settings.workingFolder, Object.keys(log.files).length);
    const { splitFiles, fixFiles } = orderDebtFixes(log, settings.maxFileLines);
    const absoluteSplitFiles = listAbsoluteSplitFiles(splitFiles, settings.projectTop);
    const numberedSteps = listNumberedSteps(listWorkflowSteps(settings, absoluteSplitFiles, fixFiles));
    return formatSkillSettingsText(settings, fixFiles.length, absoluteSplitFiles) + formatSkillStepsText(settings.workingFolder, numberedSteps);
}

export function buildSkillBody(commandText: string, workingFolder: string, logPath: string, maxFileLines: number): string {
    const { maxHelpers, filesPerAgent } = parseCommandText(commandText);
    const projectTop = readDebtPaths(workingFolder).repoRoot;
    addGitignoreLine(projectTop);
    const hasLog = existsSync(logPath);
    if (!hasLog)
        return formatMissingLogBody(logPath);
    return formatLogBody({ maxHelpers, filesPerAgent, projectTop, workingFolder, logPath, maxFileLines });
}

function main(): void {
    const commandText = readFileSync(0, "utf8");
    const workingFolder = process.cwd();
    const { logPath, maxFileLines } = readDebtPaths(workingFolder);
    process.stdout.write(buildSkillBody(commandText, workingFolder, logPath, maxFileLines));
}

if (import.meta.main) {
    main();
}
