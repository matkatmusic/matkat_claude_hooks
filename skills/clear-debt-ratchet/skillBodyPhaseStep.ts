/* Out of use: the loop is now clearDebtLoop.workflow.js.
import { resolve } from "node:path";
import { formatProgramCommand } from "./formatProgramCommand.ts";
import type { SkillBodySettings } from "./skillBodySteps.ts";

function formatRenameHelperPart(settings: SkillBodySettings): string {
    return `\`rename\`: use one helper for each entry of \`renames\`. Do not run more than ${settings.maxHelpers} helpers at the same time. Give each helper this job:
- Read the function \`functionName\` in the file \`path\`.
- Pick a new name that starts with a verb of \`FUNCTION_VERBS\`. The list is in \`${resolve(import.meta.dirname, "../../debt-ratchet/eslint.config.js")}\`.
- Report only the new name.
- Do not edit any file.`;
}

function formatRenameRunPart(): string {
    return `When all helpers end, run this command for each entry. The old name is \`functionName\`.
\`\`\`bash
${formatProgramCommand("renameExportedFunction.ts")} "<path>" <functionName> <newName>
\`\`\`
Run one command at a time. Two runs at the same time can overwrite each other.
Read each \`left for you\` line of the output. Change the text when it names the function in log text or in a test name. Leave saved data.`;
}

function formatWorkflowPart(): string {
    return `\`values\`: call the Workflow tool with only \`{"scriptPath": valueScriptPath}\`. Wait until it ends. Tell the user the files in \`sourcesWithoutReport\`.

\`fix\`: if \`fixScriptPath\` exists, call the Workflow tool with only \`{"scriptPath": fixScriptPath}\`. Wait until it ends. Tell the user the files in \`filesWithoutReport\`. If \`fixScriptPath\` does not exist, start no workflow.

This skill is the opt-in of the user. Launch each workflow at once.`;
}

export function formatPhaseStep(settings: SkillBodySettings): string {
    return `Do the phase that \`action\` names. Do only that phase.

${formatRenameHelperPart(settings)}

${formatRenameRunPart()}

${formatWorkflowPart()}

Then go to step 4.`;
}
*/
