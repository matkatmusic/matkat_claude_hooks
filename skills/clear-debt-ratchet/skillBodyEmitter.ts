#!/usr/bin/env bun
// Prints the whole /clear-debt-ratchet skill body. startLap.ts reads the debt log in each lap.
import { readFileSync } from "node:fs";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { addGitignoreLine, removeProgramAnswers } from "./fixWorkflowFolder.ts";
// import { removeGivenUpFiles, removeLapState } from "./lapState.ts";
import { removeLapState } from "./lapState.ts";
// import { DebtPhase } from "./debtPhases.ts";
// import { findPhaseEndLine } from "./phaseCheck.ts";
import { parseCommandText } from "./skillBodyCommandText.ts";
import { listLoopSteps } from "./skillBodyLoopSteps.ts";
import { writeLoopWorkflowCopy } from "./writeLoopWorkflow.ts";
import { listNumberedSteps, type SkillBodySettings } from "./skillBodySteps.ts";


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

function formatSkillStepsText(numberedSteps: string[]): string {
    return `
## Steps
${numberedSteps.join("\n\n")}

## Rules
- Do not commit. The user commits.
`;
}

// function formatPhaseEndBody(endLine: string): string {
//     return `# clear-debt-ratchet
//
// Tell the user this line and do nothing else:
//
// ${endLine}
// `;
// }

function formatLogBody(settings: SkillBodySettings): string {
    // const scriptPath = writeLoopWorkflowCopy(settings.maxHelpers, settings.filesPerAgent, settings.projectTop, settings.onlyPhase);
    const scriptPath = writeLoopWorkflowCopy(settings.maxHelpers, settings.filesPerAgent, settings.projectTop);
    const numberedSteps = listNumberedSteps(listLoopSteps(scriptPath));
    return formatSkillSettingsText(settings) + formatSkillStepsText(numberedSteps);
}

// // Each call starts with no old laps. A full run, split, or names command retries given-up files.
// function removeOldRunFiles(projectTop: string, onlyPhase: DebtPhase | undefined): void {
//     removeLapState(projectTop);
//     removeProgramAnswers(projectTop);
//     removeGivenUpFiles(projectTop, onlyPhase);
// }

// Each call starts with no old laps.
function removeOldRunFiles(projectTop: string): void {
    removeLapState(projectTop);
    removeProgramAnswers(projectTop);
}

export function buildSkillBody(commandText: string, workingFolder: string, logPath: string, maxFileLines: number): string {
    const { maxHelpers, filesPerAgent } = parseCommandText(commandText);
    const projectTop = readDebtPaths(workingFolder).repoRoot;
    // // This check comes first: a blocked phase command changes no file.
    // const endLine = onlyPhase === undefined ? undefined : findPhaseEndLine(projectTop, onlyPhase);
    // if (endLine !== undefined)
    //     return formatPhaseEndBody(endLine);
    addGitignoreLine(projectTop);
    removeOldRunFiles(projectTop);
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
