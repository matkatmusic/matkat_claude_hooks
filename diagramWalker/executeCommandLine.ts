// Runs the command of a run: line. Each word is one argument. Each arg: line is one more argument.
import { spawnSync } from "node:child_process";
import { fillSavedValues } from "./fillSavedValues.ts";
import { formatShellWord } from "./formatShellWord.ts";

function listCommandWords(commandLine: string, savedValues: Record<string, string[]>): string[] {
    const words: string[] = [];
    for (const word of commandLine.split(" ")) {
        if (word !== "")
            words.push(fillSavedValues(word, savedValues));
    }
    return words;
}

// An arg: line is not split at spaces: its whole text is one argument.
function listFilledArgs(argLines: string[], savedValues: Record<string, string[]>): string[] {
    const filledArgs: string[] = [];
    for (const argLine of argLines)
        filledArgs.push(fillSavedValues(argLine, savedValues));
    return filledArgs;
}

// The command for a message: an arg with spaces is in quotes, so a reader sees each argument.
function formatCommandText(commandLine: string, argLines: string[]): string {
    const words = [commandLine];
    for (const argLine of argLines)
        words.push(formatShellWord(argLine));
    return words.join(" ");
}

function listOutputLines(output: string): string[] {
    const lines: string[] = [];
    for (const line of output.split("\n")) {
        if (line !== "")
            lines.push(line);
    }
    return lines;
}

export function executeCommandLine(commandLine: string, savedValues: Record<string, string[]>, folder: string, limitSeconds: number, argLines: string[] = []): string[] {
    const [program, ...programArguments] = [...listCommandWords(commandLine, savedValues), ...listFilledArgs(argLines, savedValues)];
    const commandText = formatCommandText(commandLine, argLines);
    const run = spawnSync(program, programArguments, { cwd: folder, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, timeout: limitSeconds * 1000, killSignal: "SIGKILL" });
    if (run.signal === "SIGKILL")
        throw new Error(`The command passed its limit of ${limitSeconds} seconds: ${commandText}`);
    if (run.error)
        throw run.error;
    if (run.status !== 0)
        throw new Error(`The command ended with exit code ${run.status}: ${commandText}\n${run.stdout}${run.stderr}`);
    return listOutputLines(run.stdout);
}
