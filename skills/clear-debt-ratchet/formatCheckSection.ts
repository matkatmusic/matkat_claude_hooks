// The check section of a fix prompt: one command loop for every file kind.
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import type { FixFacts } from "./buildFixPrompt.ts";
import { formatFullCheckLines, formatNoHideSentences, formatTypeErrorRule } from "./formatDebtCheck.ts";

// Some messages never clear, and they can hide others behind the limit of 25 per run.
export function getStopRuleLines(checkCommand: string): string[] {
    return [
        "The command prints at most 25 messages. Leave the loop in each of these cases:",
        "- A run prints only messages that you must not fix or cannot fix in your files. Examples: a file name, or a variable that you keep.",
        "- Two runs in sequence print the same messages.",
        "Then run your last command one time with --all at the end, for all messages:",
        `    ${checkCommand} --all`,
        "Fix each message that you are allowed to fix. Then stop. Do not start the loop again.",
        // "End your answer with one line for each message that stays in your own file
        // or on a line that you changed: left for you: <file>: <message>",
    ];
}

// The command has the new test path, and it fails on a path that does not exist.
export function getNewTestFirstLines(facts: FixFacts): string[] {
    if (!facts.isNewTestFile)
        return [];
    return ["Write the new test file before the first run of the command."];
}

// The command reflows and repairs, so the text that a helper read can be old.
export function getReadAgainLine(): string {
    return "The command can change the files. After each run, read a file again before you edit it.";
}

function getExitCodeLines(): string[] {
    return [
        "Exit code 1 means that the command printed messages. That is the normal result, not a failure.",
        "Exit code 2 means that a path does not exist. Remove that path and run the command again.",
        "On exit code 3, stop and report the output.",
    ];
}

function getFirstRunLines(facts: FixFacts): string[] {
    return [...getNewTestFirstLines(facts), "Run this command:", `    ${facts.checkCommand}`];
}

// With --kind in the command, the same loop does only the work of that kind.
// The walk that asks for picks runs the check and the Python tests itself (checkJob.ts).
export function formatProgramCheckSection(sourcePath: string): string[] {
    const runLine = isPythonFile(sourcePath)
        ? "A program runs the debt check and the tests after your edits. Do not run them."
        : "A program runs the debt check after your edits. Do not run it.";
    return [
        "",
        "## Debt check",
        // "A program runs the debt check and the tests after your edits. Do not run them.",
        runLine,
        "When it sends you failures, repair them.",
    ];
}

export function formatCheckSection(facts: FixFacts): string[] {
    if (facts.asksForPicks)
        return formatProgramCheckSection(facts.sourcePath);
    return formatLoopCheckSection(facts);
}

function formatLoopCheckSection(facts: FixFacts): string[] {
    return [
        "",
        "## Debt check",
        ...formatFullCheckLines(facts.checkCommand),
        ...getFirstRunLines(facts),
        "Fix each message that it prints. Run the command again. Repeat until it prints nothing.",
        getReadAgainLine(),
        `In a file other than ${facts.sourcePath}, fix only a message on a line that you changed. Do not report the others. ${formatTypeErrorRule()}`,
        ...getStopRuleLines(facts.checkCommand),
        ...getExitCodeLines(),
        // The command fails on other file kinds.
        "Add the path of each other .ts, .py, .css or .html file you changed at the end of the command.",
        formatNoHideSentences(facts.sourcePath),
    ];
}
