#!/usr/bin/env bun
// Prints the whole /clear-debt-ratchet skill body. startLap.ts reads the debt log in each lap.
// import { existsSync, readFileSync } from "node:fs";
import { readFileSync } from "node:fs";
// import { resolve } from "node:path";
// import { sortDebtFixes, readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { addGitignoreLine } from "./fixWorkflowFolder.ts";
import { removeLapState } from "./lapState.ts";
import { parseCommandText } from "./skillBodyCommandText.ts";
import { listLoopSteps } from "./skillBodyLoopSteps.ts";
import { writeLoopWorkflowCopy } from "./writeLoopWorkflow.ts";
// import { listNumberedSteps, listWorkflowSteps, type SkillBodySettings } from "./skillBodySteps.ts";
import { listNumberedSteps, type SkillBodySettings } from "./skillBodySteps.ts";

// function formatFileNameIntro(fileCount: number): string {
//     return `# clear-debt-ratchet
// The debt log holds only file names that break the naming rule: ${fileCount} file(s). Start no workflow and no helper.
// ## Steps
// `;
// }
//
// function formatFileNameSteps(workingFolder: string): string {
//     return `### Step 1
// Run this command in the folder \`${workingFolder}\`. It renames the files and changes the import text.
// \`\`\`bash
// bun "${import.meta.dirname}/renameDebtFiles.ts"
// \`\`\`
// The output can be long. Tell the user how many files got a new name.
// Show every line that starts with \`left for you:\`. If the command fails, show the error and stop.
// ### Step 2
// Tell the user to run \`/debt-ratchet\` again. It then finds the other debt.
// `;
// }
//
// function formatFileNameRules(): string {
//     return `## Rules
// - Do not commit and do not stage. The user commits.
// `;
// }
//
// function formatFileNameBody(workingFolder: string, fileCount: number): string {
//     return formatFileNameIntro(fileCount) + formatFileNameSteps(workingFolder) + formatFileNameRules();
// }
//
// function formatMissingLogBody(logPath: string): string {
//     return `# clear-debt-ratchet
//
// The debt log does not exist: \`${logPath}\`
// Tell the user to run \`/debt-ratchet\` first. Then stop. Do nothing else.
// `;
// }
//
// function listAbsoluteSplitFiles(splitFiles: string[], projectTop: string): string[] {
//     const absoluteSplitFiles: string[] = [];
//     for (const path of splitFiles)
//         absoluteSplitFiles.push(resolve(projectTop, path));
//     return absoluteSplitFiles;
// }
//
// function formatSplitList(absoluteSplitFiles: string[]): string {
//     const splitList: string[] = [];
//     for (const path of absoluteSplitFiles)
//         splitList.push(`- \`${path}\``);
//     return splitList.join("\n");
// }

// function formatSkillSettingsText(settings: SkillBodySettings, fixFileCount: number, absoluteSplitFiles: string[]): string {
// - Files to fix: ${fixFileCount}
// - Files to split first: ${absoluteSplitFiles.length}
// ${formatSplitList(absoluteSplitFiles)}
function formatSkillSettingsText(settings: SkillBodySettings): string {
    return `# clear-debt-ratchet

- Max helpers at the same time: ${settings.maxHelpers}
- Files for one helper: ${settings.filesPerAgent}
- Project folder: \`${settings.projectTop}\`
- Debt log: \`${settings.logPath}\`
- Max lines of a file: ${settings.maxFileLines}
`;
}

// Out of use: the chat runs no command and no helper, the loop workflow does.
// function formatSkillStepsText(workingFolder: string, numberedSteps: string[]): string {
//     return `
// Run each command below in the folder \`${workingFolder}\`.
//
// ## Steps
// ${numberedSteps.join("\n\n")}
//
// ## Rules
// - Give the user one status update after all helpers finish. Do not report each helper as it finishes.
// - Do not commit. The user commits.
// - Do not ask the user between laps. Go on until step 5.
// `;
// }

function formatSkillStepsText(numberedSteps: string[]): string {
    return `
## Steps
${numberedSteps.join("\n\n")}

## Rules
- Do not commit. The user commits.
`;
}

function formatLogBody(settings: SkillBodySettings): string {
    // const log: DebtLog = JSON.parse(readFileSync(settings.logPath, "utf8"));
    // if (log.isFileNameLayer)
    //     return formatFileNameBody(settings.workingFolder, Object.keys(log.files).length);
    // const { splitFiles, fixFiles } = sortDebtFixes(log, settings.maxFileLines);
    // const absoluteSplitFiles = listAbsoluteSplitFiles(splitFiles, settings.projectTop);
    // const numberedSteps = listNumberedSteps(listWorkflowSteps(settings, absoluteSplitFiles, fixFiles));
    // const numberedSteps = listNumberedSteps(listLoopSteps(settings));
    // return formatSkillSettingsText(settings, fixFiles.length, absoluteSplitFiles) + formatSkillStepsText(settings.workingFolder, numberedSteps);
    const scriptPath = writeLoopWorkflowCopy(settings.maxHelpers, settings.filesPerAgent, settings.projectTop);
    const numberedSteps = listNumberedSteps(listLoopSteps(scriptPath));
    return formatSkillSettingsText(settings) + formatSkillStepsText(numberedSteps);
}

export function buildSkillBody(commandText: string, workingFolder: string, logPath: string, maxFileLines: number): string {
    const { maxHelpers, filesPerAgent } = parseCommandText(commandText);
    const projectTop = readDebtPaths(workingFolder).repoRoot;
    addGitignoreLine(projectTop);
    // const hasLog = existsSync(logPath);
    // if (!hasLog)
    //     return formatMissingLogBody(logPath);
    // Each call of the skill starts with no old laps.
    removeLapState(projectTop);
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
