// The check that a fix helper runs on its files after its edits, and the prompt lines about it.
import { existsSync } from "node:fs";
import { basename, dirname } from "node:path";
// import { getEslintBin, getEslintConfig } from "../../debt-ratchet/debtEslint.ts";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import type { DebtKind } from "./debtKinds.ts";
import { getTestHelperPath } from "./formatTestHelperLine.ts";

// A kind with no helper file gives the source path back.
function getHelperPathOfPair(sourcePath: string, testPath: string | undefined): string {
    if (testPath === undefined)
        return getTestHelperPath(sourcePath);
    const isPython = isPythonFile(sourcePath);
    if (isPython)
        return `${dirname(testPath)}/${basename(sourcePath, ".py")}TestHelpers.py`;
    return getTestHelperPath(testPath);
}

// A test helper file that exists is checked with its source or test file.
export function listCheckPaths(sourcePath: string, testPath: string | undefined): string[] {
    const checkPaths = testPath === undefined ? [sourcePath] : [sourcePath, testPath];
    const helperPath = getHelperPathOfPair(sourcePath, testPath);
    const isNewPath = !checkPaths.includes(helperPath);
    if (isNewPath) {
        const isPresent = existsSync(helperPath);
        if (isPresent)
            checkPaths.push(helperPath);
    }
    return checkPaths;
}

// checkDebt.ts starts eslint at the repo root of each file: eslint skips a file outside its start folder.
// export function getDebtCheckCommand(filePaths: string[]): string {
// export function getDebtCheckCommand(filePaths: string[], isTestFormOnly = false): string {
export function getDebtCheckCommand(filePaths: string[], kind?: DebtKind): string {
    const quotedPaths: string[] = [];
    for (const filePath of filePaths)
        quotedPaths.push(`"${filePath}"`);
    // filePaths[0] is the source path.
    // const isPythonSource = isPythonFile(filePaths[0]);
    // const formFlag = isTestFormOnly ? "--test-form-only " : "";
    const kindFlag = kind === undefined ? "" : `--kind ${kind} `;
    // if (isPythonSource)
    //     // return `bun "${import.meta.dirname}/checkPythonDebt.ts" ${quotedPaths.join(" ")}`;
    //     return `bun "${import.meta.dirname}/checkPythonDebt.ts" ${formFlag}${quotedPaths.join(" ")}`;
    // return `cd / && "${getEslintBin()}" --config "${getEslintConfig()}" --no-warn-ignored ${quotedPaths.join(" ")}`;
    return `bun "${import.meta.dirname}/checkDebt.ts" ${kindFlag}${quotedPaths.join(" ")}`;
}

// checkDebt.ts reports a test that is off or gone. It changes no file.
export function formatTestKeepSection(): string[] {
    return [
        "",
        "## Tests",
        "Do not turn a test off. Do not turn a commented-out test on. Do not remove a test.",
        "Do not change what a test checks.",
        "When you remove a describe block, put its name and one space at the start of each test name in it.",
        // "A check after your work puts a file back to its old text",
        "The debt check reports each test that is off or gone.",
        // "when a test in it is off, on or gone.",
        // "When you cannot do your task and obey these rules, stop. Write this one line in your report: left for you: <file>: <reason>",
        "When you cannot do your task and obey these rules, stop.",
    ];
}

export function formatNoHideSentences(sourcePath: string): string {
    const isPythonSource = isPythonFile(sourcePath);
    if (isPythonSource)
        return "Do not hide a message: add no # noqa comment. Add no # test-helpers line to a file that is not a test helper.";
    return "Do not hide a message: add no eslint-disable comment.";
}

function getNewMessageRuleLines(): string[] {
    return [
        "Run the full check before your first edit. Keep its output. It shows the old messages.",
        "Use only that output as the old messages. Do not use git to find them.",
        "Leave out a path that does not exist yet.",
        "Before you edit another file that exists, run the full check on it and keep that output.",
        "Run the full check again after your edits. It must show no message that the first output did not show.",
        "A message that only moved to another line or file is not new. A new line count does not make it new.",
        "When your edit adds a message, change your edit. Obey both rules, for example with small functions.",
        // "Do not repair the old messages of other kinds.",
        "Do not repair the old messages of other kinds. Type errors are not part of this rule.",
    ];
}

export function formatTypeErrorRule(): string {
    return "Repair each type error that the check shows for a file in your command, also on a line that you did not change.";
}

// A command with --kind shows one kind. The full check is the same command with no --kind and no message limit.
export function formatFullCheckLines(checkCommand: string): string[] {
    const kindFlag = /--kind \w+ /;
    const fullCommand = checkCommand.replace(kindFlag, "");
    const isAlreadyFull = fullCommand === checkCommand;
    if (isAlreadyFull)
        return [];
    return [
        "Your edit can add a message of another kind. The check with --kind does not show it. The full check shows more kinds:",
        `    ${fullCommand} --all`,
        ...getNewMessageRuleLines(),
    ];
}

export function formatDebtCheckSection(checkCommand: string, sourcePath: string): string[] {
    return [
        "",
        "## Debt check",
        ...formatFullCheckLines(checkCommand),
        "After your edits, run this check. Add the path of each other file you changed at the end of the command:",
        `    ${checkCommand}`,
        "Exit code 1 means that the check found messages. That is the normal result, not a failure.",
        "Exit code 2 means that a path in the command does not exist. Remove that path from the command and run the command again.",
        "On exit code 3, stop and report the output.",
        // Old text: repair until the check shows no message for each file in the command.
        `Repair until the check shows no message for ${sourcePath}. In each other file that the command names, and in each file that you add, repair only a message on a line that you changed. ${formatTypeErrorRule()}`,
        "A repair of one message must not bring back another message. When two rules pull against each other (for example the named const rule and the function length rule), pick a change that meets both, such as a new helper function.",
        // Old text: if you cannot reach 0 messages for a file, name the conflicting messages.  Also: no eslint-disable comment.
        `If you cannot reach 0 messages for ${sourcePath}, name the two messages that conflict in your report. ${formatNoHideSentences(sourcePath)}`,
    ];
}
