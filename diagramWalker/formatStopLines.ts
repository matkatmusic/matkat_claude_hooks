// The text that the walker prints at a stop: the block, the instruction, and the exact next command.
import { formatShellWord } from "./formatShellWord.ts";
import { StopKind, type Stop } from "./walkSteps.ts";

// Turned off: formatShellWord.ts holds it now, because executeCommandLine.ts uses it too.
// function formatShellWord(word: string): string {
//     const isSafe = /^[\w@%+=:,./-]+$/.test(word);
//     if (isSafe)
//         return word;
//     return `'${word.replaceAll("'", "'\\''")}'`;
// }

// The --cwd word makes the walker find the run file of the project root from any shell folder.
function formatNextCommand(walkerPath: string, projectRoot: string, walkName: string, blockId: string, ...extraWords: string[]): string {
    const words = ["bun", `--cwd=${projectRoot}`, walkerPath, "next", walkName, blockId, ...extraWords];
    const shellWords: string[] = [];
    for (const word of words)
        shellWords.push(formatShellWord(word));
    return shellWords.join(" ");
}

function formatValuesWord(savesNames: string[]): string {
    const pairs: string[] = [];
    for (const name of savesNames)
        pairs.push(`"${name}":"<text>"`);
    return `values={${pairs.join(",")}}`;
}

function formatAskLines(stop: Stop, walkName: string, walkerPath: string, projectRoot: string): string[] {
    const lines = [`choices: ${stop.choices.join(", ")}`];
    for (const choice of stop.choices) {
        const extraWords = choice === stop.noFitChoice ? [choice, "reason=<reason>"] : [choice];
        lines.push(`next command for ${choice}: ${formatNextCommand(walkerPath, projectRoot, walkName, stop.blockId, ...extraWords)}`);
    }
    return lines;
}

function formatAgentLines(stop: Stop, walkName: string, walkerPath: string, projectRoot: string): string[] {
    const extraWords = stop.savesNames === undefined ? [] : [formatValuesWord(stop.savesNames)];
    return [`next command: ${formatNextCommand(walkerPath, projectRoot, walkName, stop.blockId, ...extraWords)}`];
}

export function formatStopLines(stop: Stop, walkName: string, walkerPath: string, projectRoot: string): string[] {
    if (stop.kind === StopKind.Exit)
        return [`end: ${stop.endKind}`, `block: ${stop.blockId}`, `result: ${stop.instruction}`];
    const lines = [`block: ${stop.blockId}`, "instruction:", ...stop.instruction.split("\n")];
    if (stop.kind === StopKind.Ask)
        return [...lines, ...formatAskLines(stop, walkName, walkerPath, projectRoot)];
    return [...lines, ...formatAgentLines(stop, walkName, walkerPath, projectRoot)];
}
