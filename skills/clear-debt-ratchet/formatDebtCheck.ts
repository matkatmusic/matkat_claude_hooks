// The check that a fix helper runs on its files after its edits, and the prompt lines about it.
import { getEslintBin, getEslintConfig } from "../../debt-ratchet/debtEslint.ts";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";

// eslint skips a file outside its start folder and exits 0, so the command starts at the root.
export function getDebtCheckCommand(filePaths: string[]): string {
    const quotedPaths: string[] = [];
    for (const filePath of filePaths)
        quotedPaths.push(`"${filePath}"`);
    // filePaths[0] is the source path.
    const isPythonSource = isPythonFile(filePaths[0]);
    if (isPythonSource)
        return `bun "${import.meta.dirname}/checkPythonDebt.ts" ${quotedPaths.join(" ")}`;
    return `cd / && "${getEslintBin()}" --config "${getEslintConfig()}" --no-warn-ignored ${quotedPaths.join(" ")}`;
}

// testGuard.ts checks the first three rules after the work of the helpers.
export function formatTestKeepSection(): string[] {
    return [
        "",
        "## Tests",
        "Do not turn a test off. Do not turn a commented-out test on. Do not remove a test.",
        "Do not change what a test checks.",
        "When you remove a describe block, put its name and one space at the start of each test name in it.",
        "A check after your work puts a file back to its old text when a test in it is off, on or gone.",
        "When you cannot do your task and obey these rules, stop. Write this one line in your report: left for you: <file>: <reason>",
    ];
}

function formatNoHideSentences(sourcePath: string): string {
    const isPythonSource = isPythonFile(sourcePath);
    if (isPythonSource)
        return "Do not hide a message: add no # noqa comment. Add no # test-helpers line to a file that is not a test helper.";
    return "Do not hide a message: add no eslint-disable comment.";
}

export function formatDebtCheckSection(checkCommand: string, sourcePath: string): string[] {
    return [
        "",
        "## Debt check",
        "After your edits, run this check. Add the path of each other file you changed at the end of the command:",
        `    ${checkCommand}`,
        "Exit code 1 means that the check found messages. That is the normal result, not a failure.",
        "Exit code 2 means that a path in the command does not exist. Remove that path from the command and run the command again.",
        // Old text: repair until the check shows no message for each file in the command.
        `Repair until the check shows no message for ${sourcePath}. In each other file that the command names, and in each file that you add, repair only a message on a line that you changed.`,
        "A repair of one message must not bring back another message. When two rules pull against each other (for example the named const rule and the function length rule), pick a change that meets both, such as a new helper function.",
        // Old text: if you cannot reach 0 messages for a file, name the conflicting messages.
        // Also: no eslint-disable comment.
        `If you cannot reach 0 messages for ${sourcePath}, name the two messages that conflict in your report. ${formatNoHideSentences(sourcePath)}`,
    ];
}
