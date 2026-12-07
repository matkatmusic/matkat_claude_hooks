#!/usr/bin/env bun
// Prints the whole /clear-debt-ratchet skill body from the debt log at invoke time.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { orderDebtFixes, readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
// import { getFixWorkflowCopyPath, writeFixWorkflowCopy } from "./writeFixWorkflow.ts";
import { addGitignoreLine, getFixWorkflowCopyPath, getPromptsFolder, writeFixWorkflowCopy } from "./writeFixWorkflow.ts";

const DEFAULT_MAX_HELPERS = 4;

function wrapShellWord(text: string): string {
    return `'${text.replaceAll("'", `'\\''`)}'`;
}

// function formatWorkflowStep(scriptPath: string, maxHelpers: number): string {
// function formatWorkflowStep(scriptPath: string, maxHelpers: number, promptsFolder: string): string {
function formatWorkflowStep(scriptPath: string, maxHelpers: number, filesPerAgent: number, promptsFolder: string): string {
    // Old line: The workflow starts one helper for each file. It never runs more than ${maxHelpers} helpers at the same time.
    return `Call the Workflow tool with only the input below. This skill is the opt-in of the user. Launch the workflow at once.
The workflow starts one helper for each group of ${filesPerAgent} file(s). It never runs more than ${maxHelpers} helpers at the same time.
\`\`\`json
${JSON.stringify({ scriptPath })}
\`\`\`
The result has \`fixedFileCount\` and \`filesWithoutReport\`. Tell the user the files in \`filesWithoutReport\`.
The workflow runs in the background. Wait until it ends, because each helper reads its prompt file.
After the workflow ends, remove the prompt files:
\`\`\`bash
rm -rf ${wrapShellWord(promptsFolder)}
\`\`\`
Then run the full test suite one time yourself. Fix the failures.`;
}

function formatFileNameBody(workingFolder: string, fileCount: number): string {
    return `# clear-debt-ratchet
The debt log holds only file names that break the naming rule: ${fileCount} file(s). Start no workflow and no helper.
## Steps
### Step 1
Run this command in the folder \`${workingFolder}\`. It renames the files and changes the import text.
\`\`\`bash
bun "${import.meta.dirname}/renameDebtFiles.ts"
\`\`\`
The output can be long. Tell the user how many files got a new name. Show every line that starts with \`left for you:\`. If the command fails, show the error and stop.
### Step 2
Tell the user to run \`/debt-ratchet\` again. It then finds the other debt.
## Rules
- Do not commit and do not stage. The user commits.
`;
}

export function buildSkillBody(commandText: string, workingFolder: string, logPath: string, maxFileLines: number): string {
    // const firstWord = commandText.trim().split(/\s+/)[0];
    const [firstWord, secondWord] = commandText.trim().split(/\s+/);
    const hasNoWord = firstWord === "";
    const maxHelpersText = hasNoWord ? String(DEFAULT_MAX_HELPERS) : firstWord;
    const isPositiveWholeNumber = /^[1-9]\d*$/.test(maxHelpersText);
    if (!isPositiveWholeNumber)
        throw new Error(`The max number of helpers is a whole number of 1 or more, got: ${firstWord}`);
    const maxHelpers = Number(maxHelpersText);
    const filesPerAgentText = secondWord ?? "1";
    const isPositiveFileCount = /^[1-9]\d*$/.test(filesPerAgentText);
    if (!isPositiveFileCount)
        throw new Error(`The number of files per agent is a whole number of 1 or more, got: ${secondWord}`);
    const filesPerAgent = Number(filesPerAgentText);
    const projectTop = readDebtPaths(workingFolder).repoRoot;
    addGitignoreLine(projectTop);
    const promptsFolder = getPromptsFolder(projectTop);

    const hasLog = existsSync(logPath);
    if (!hasLog)
        return `# clear-debt-ratchet

The debt log does not exist: \`${logPath}\`
Tell the user to run \`/debt-ratchet\` first. Then stop. Do nothing else.
`;

    const log: DebtLog = JSON.parse(readFileSync(logPath, "utf8"));
    if (log.isFileNameLayer)
        return formatFileNameBody(workingFolder, Object.keys(log.files).length);
    const { splitFiles, fixFiles } = orderDebtFixes(log, maxFileLines);
    const reportCommand = `bun "${resolve(import.meta.dirname, "../../debt-ratchet/debtRatchetReport.ts")}"`;
    const splitList: string[] = [];
    // for (const path of splitFiles)
    //     splitList.push(`- \`${path}\``);
    const absoluteSplitFiles: string[] = [];
    for (const path of splitFiles)
        absoluteSplitFiles.push(resolve(projectTop, path));
    for (const path of absoluteSplitFiles)
        splitList.push(`- \`${path}\``);
    const hasSplitFiles = splitFiles.length > 0;
    const hasFixFiles = fixFiles.length > 0;
    const steps: string[] = [];
    if (hasSplitFiles) {
        const jobs: string[] = [];
        // for (const path of splitFiles)
        for (const path of absoluteSplitFiles)
            jobs.push(`Job for \`${path}\`:
- Split \`${path}\` into files that each have fewer than ${maxFileLines} lines.
- Update every import of the moved code. Find the imports with \`rg\`.
- Move or split the tests so that each new file has a test file.
- Do not run tests.
- Do not commit and do not stage.`);
        steps.push(`Split the files. Use one helper for each job below. Do not run more than ${maxHelpers} helpers at the same time. When a helper finishes, start the next one.

${jobs.join("\n\n")}`);
        steps.push(`Write the debt log again, because the splits make new files:
\`\`\`bash
${reportCommand}
\`\`\``);
        // steps.push(`Write the workflow copy. Run this command in the folder \`${workingFolder}\`. It writes the copy into that folder.
        steps.push(`Write the workflow copy. Run this command in the folder \`${workingFolder}\`. It writes the copy into the project folder \`${projectTop}\`.
\`\`\`bash
bun "${import.meta.dirname}/writeFixWorkflow.ts" ${maxHelpers} ${filesPerAgent}
\`\`\``);
        // steps.push(formatWorkflowStep(getFixWorkflowCopyPath(workingFolder), maxHelpers));
        // steps.push(formatWorkflowStep(getFixWorkflowCopyPath(projectTop), maxHelpers, promptsFolder));
        steps.push(formatWorkflowStep(getFixWorkflowCopyPath(projectTop), maxHelpers, filesPerAgent, promptsFolder));
    }
    else if (hasFixFiles) {
        // const { scriptPath } = writeFixWorkflowCopy(maxHelpers, workingFolder, logPath, fixFiles);
        // const { scriptPath } = writeFixWorkflowCopy(maxHelpers, projectTop, logPath, fixFiles);
        const { scriptPath } = writeFixWorkflowCopy(maxHelpers, filesPerAgent, projectTop, logPath, fixFiles);
        // steps.push(formatWorkflowStep(scriptPath, maxHelpers));
        // steps.push(formatWorkflowStep(scriptPath, maxHelpers, promptsFolder));
        steps.push(formatWorkflowStep(scriptPath, maxHelpers, filesPerAgent, promptsFolder));
    }
    else {
        steps.push("There is no file to fix. Go to the next step.");
    }
    steps.push(`Rename the exported functions. First, list them:
\`\`\`bash
bun "${import.meta.dirname}/orderDebtFixes.ts" --renames
\`\`\`
Each entry has \`path\` and \`functionName\`. Use one helper for each entry, one helper at a time. Give each helper this job with the values of its entry:
- Rename the function \`functionName\` of the file \`path\` to start with a verb from \`FUNCTION_VERBS\`.
- Update every import. Find the imports with \`rg\`.
- Run the full test suite. Fix the failures that the rename caused.
- Do not commit and do not stage.`);
    steps.push(`Write the debt log one more time. Tell the user the new total and the files that still have debt.
\`\`\`bash
${reportCommand}
\`\`\``);

    const numberedSteps: string[] = [];
    for (let index = 0; index < steps.length; index++)
        numberedSteps.push(`### Step ${index + 1}\n${steps[index]}`);
    return `# clear-debt-ratchet

- Max helpers at the same time: ${maxHelpers}
- Files for one helper: ${filesPerAgent}
- Project folder: \`${projectTop}\`
- Debt log: \`${logPath}\`
- Max lines of a file: ${maxFileLines}
- Files to fix: ${fixFiles.length}
- Files to split first: ${splitFiles.length}
${splitList.join("\n")}

Run each command below in the folder \`${workingFolder}\`.

## Steps
${numberedSteps.join("\n\n")}

## Rules
- Give the user one status update after all helpers finish. Do not report each helper as it finishes.
- Do not commit. The user commits.
`;
}

if (import.meta.main) {
    const commandText = readFileSync(0, "utf8");
    const workingFolder = process.cwd();
    const { logPath, maxFileLines } = readDebtPaths(workingFolder);
    process.stdout.write(buildSkillBody(commandText, workingFolder, logPath, maxFileLines));
}
