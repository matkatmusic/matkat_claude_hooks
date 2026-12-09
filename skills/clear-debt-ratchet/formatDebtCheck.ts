// The check that a fix helper runs on its files after its edits, and the prompt lines about it.
import { getEslintBin, getEslintConfig } from "../../debt-ratchet/debtEslint.ts";

// eslint skips a file outside its start folder and exits 0, so the command starts at the root.
export function getDebtCheckCommand(filePaths: string[]): string {
    const quotedPaths: string[] = [];
    for (const filePath of filePaths)
        quotedPaths.push(`"${filePath}"`);
    return `cd / && "${getEslintBin()}" --config "${getEslintConfig()}" --no-warn-ignored ${quotedPaths.join(" ")}`;
}

export function formatDebtCheckSection(checkCommand: string, sourcePath: string): string[] {
    return [
        "",
        "## Debt check",
        "After your edits, run this check. Add the path of each other file you changed at the end of the command:",
        `    ${checkCommand}`,
        "Exit code 1 means that the check found messages. That is the normal result, not a failure.",
        "Exit code 2 means that a path in the command does not exist. Remove that path from the command and run the command again.",
        // "Repair until the check shows no message for each file in the command, also each file that you added.",
        // "Repair until the check shows no message for the files that the command above names. In a file that you add, repair only a message on a line that you changed.",
        `Repair until the check shows no message for ${sourcePath}. In each other file that the command names, and in each file that you add, repair only a message on a line that you changed.`,
        "A repair of one message must not bring back another message. When two rules pull against each other (for example the named const rule and the function length rule), pick a change that meets both, such as a new helper function.",
        // "If you cannot reach 0 messages for a file, name the file and the two messages that conflict in your report. Do not hide a message: add no eslint-disable comment.",
        `If you cannot reach 0 messages for ${sourcePath}, name the two messages that conflict in your report. Do not hide a message: add no eslint-disable comment.`,
    ];
}
