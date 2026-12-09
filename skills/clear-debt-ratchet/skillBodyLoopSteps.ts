// The two steps of the /clear-debt-ratchet skill body. The loop itself is clearDebtLoop.workflow.js.
export function listLoopSteps(scriptPath: string): string[] {
    return [
        `Call the Workflow tool with only \`${JSON.stringify({ scriptPath })}\`. This skill is the opt-in of the user. Launch the workflow at once.`,
        `Wait until the workflow ends. Then tell the user the report that it returns.`,
    ];
}

/* The prose loop steps went out of use.
import type { SkillBodySettings } from "./skillBodySteps.ts";
import { formatProgramCommand } from "./formatProgramCommand.ts";
import { formatPhaseStep } from "./skillBodyPhaseStep.ts";
import { formatLastStep, formatTestStep } from "./skillBodyEndSteps.ts";

function formatStartLapStep(settings: SkillBodySettings): string {
    return `Start a lap. Run:
\`\`\`bash
${formatProgramCommand("startLap.ts")} ${settings.maxHelpers} ${settings.filesPerAgent}
\`\`\`
The program scans the repo and prints JSON. Show every \`leftForYou\` line to the user. Then read \`action\`.
- \`done\` or \`stop\`: go to step 5.
- \`limit\`: go to step 6.
- \`split\`: go to step 2.
- \`rename\`, \`values\` or \`fix\`: go to step 3.

For \`done\`, \`stop\` and \`limit\`, keep \`total\`, \`lapCount\`, \`reason\` and \`filesWithDebt\` for the last report.`;
}

function formatSplitStep(settings: SkillBodySettings): string {
    return `Split each path of \`splitFiles\`. Use one helper for each file. Do not run more than ${settings.maxHelpers} helpers at the same time. Give each helper this job:
- Split the file into files that each have fewer than \`maxFileLines\` lines. Write the number from the JSON.
- Update every import of the moved code. Find the imports with \`rg\`.
- Move or split the tests so that each new file has a test file.
- Do not run tests.
- Do not commit and do not stage.

When all helpers end, go to step 4.`;
}

function formatWorkflowParts(): string {
    return `a. If \`fixScriptPath\` exists, call the Workflow tool with only \`{"scriptPath": fixScriptPath}\` and wait until it ends. Tell the user the files in \`filesWithoutReport\`.
b. If \`valueScriptPath\` exists, call the Workflow tool with only \`{"scriptPath": valueScriptPath}\` and wait until it ends. Tell the user the files in \`sourcesWithoutReport\`.`;
}

function formatRenamePart(): string {
    return `c. For each entry of \`proposedRenames\` of the fix workflow result, run:
\`\`\`bash
${formatProgramCommand("renameExportedFunction.ts")} <path> <oldName> <newName>
\`\`\`
For each entry of \`renames\` that has no proposed rename: pick a new name yourself that starts with a verb of \`FUNCTION_VERBS\` and run the same program. For each \`left for you\` line, change the text when it names the function in log text or a test name. Leave saved data.`;
}

function formatFixStep(): string {
    return `Fix the files.
${formatWorkflowParts()}
${formatRenamePart()}
d. This skill is the opt-in of the user. Launch each workflow at once. Then go to step 4.`;
}

function formatCheckStep(settings: SkillBodySettings): string {
    return `Check the lap. Run:
\`\`\`bash
${formatProgramCommand("checkLap.ts")}
\`\`\`
If \`repairJobs\` is empty, go to step 1. Else use one helper for each repair job, at most ${settings.maxHelpers} at the same time. The job: repair the \`problems\` of \`filePath\`, edit only that file, do not run tests, do not commit. Then run the check again. If a problem is still there after 2 repair rounds, stop and tell the user the problem.`;
}

function formatLastStep(): string {
    return `Run the full test suite one time. Fix the failures. Then run:
\`\`\`bash
${formatProgramCommand("checkLap.ts")} --last
\`\`\`
If \`repairJobs\` is not empty: use one helper for each repair job as in step 4, then run the same command again. Do not go to step 1 from here. If a problem is still there after 2 repair rounds, stop and tell the user the problem.
Tell the user: the last total, the number of laps, the reason of a stop, and each file of \`filesWithDebt\`.`;
}

export function listLoopSteps(settings: SkillBodySettings): string[] {
    return [formatStartLapStep(settings), formatSplitStep(settings), formatPhaseStep(settings), formatCheckStep(settings), formatTestStep(settings), formatLastStep()];
}
*/
