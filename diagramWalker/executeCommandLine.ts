// Runs the command of a run: line. Each word is one argument. Each arg: line is one more argument.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fillSavedValues } from "./fillSavedValues.ts";
import { formatShellWord } from "./formatShellWord.ts";
import { appendWalkerLog, readWalkerLogTarget } from "./walkerLog.ts";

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

// With a log, the relay runs the command and writes each line as it arrives.
// A missing program runs directly, so spawnSync gives its usual error.
function spawnCommand(program: string, programArguments: string[], folder: string, limitSeconds: number) {
    const target = readWalkerLogTarget();
    const options = { cwd: folder, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, killSignal: "SIGKILL" } as const;
    const isProgramFound = Bun.which(program, { cwd: folder }) !== null;
    if (target !== undefined && isProgramFound) {
        const relayArguments = [join(import.meta.dirname, "relayCommand.ts"), target.path, target.walkName, String(limitSeconds), program, ...programArguments];
        // the relay owns the limit; this later limit only ends a relay that hangs
        return spawnSync(process.execPath, relayArguments, { ...options, timeout: (limitSeconds + 5) * 1000 });
    }
    return spawnSync(program, programArguments, { ...options, timeout: limitSeconds * 1000 });
}

// The command is logged before the run, so a killed walker shows the command it was in.
function executeLoggedProgram(commandText: string, program: string, programArguments: string[], folder: string, limitSeconds: number) {
    appendWalkerLog(`command: ${commandText}`);
    const run = spawnCommand(program, programArguments, folder, limitSeconds);
    // const outputText = `${run.stdout ?? ""}${run.stderr ?? ""}`;
    // if (outputText !== "")
    //     appendWalkerLog(outputText);
    appendWalkerLog(`command exit: ${run.status ?? run.signal}`);
    return run;
}

export function executeCommandLine(commandLine: string, savedValues: Record<string, string[]>, folder: string, limitSeconds: number, argLines: string[] = []): string[] {
    const [program, ...programArguments] = [...listCommandWords(commandLine, savedValues), ...listFilledArgs(argLines, savedValues)];
    const commandText = formatCommandText(commandLine, argLines);
    const run = executeLoggedProgram(commandText, program, programArguments, folder, limitSeconds);
    if (run.signal === "SIGKILL")
        throw new Error(`The command passed its limit of ${limitSeconds} seconds: ${commandText}`);
    if (run.error)
        throw run.error;
    if (run.status !== 0)
        throw new Error(`The command ended with exit code ${run.status}: ${commandText}\n${run.stdout}${run.stderr}`);
    return listOutputLines(run.stdout);
}
