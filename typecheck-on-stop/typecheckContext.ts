import { basename, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { getSetting } from "../shared/settings.ts";
import { getSessionStatePath } from "../shared/sessionState.ts";
import { getStateKeyPath } from "./typecheckEditedFiles.ts";
import type { StopInput } from "./typecheckEditedFiles.ts";

interface TypeCheckErrors {
    editedFileErrors: string[];
    otherFileErrors: string[];
}

export interface TypeCheckContext extends TypeCheckErrors {
    run: SpawnSyncReturns<string>;
    countPath: string;
    maxErrorLines: number;
}

function readErrorFilePath(errorLine: string, cwd: string): string | undefined {
    const isGlobalError = errorLine.startsWith("error TS");
    if (isGlobalError)
        return undefined;
    const messageStart = errorLine.indexOf(": error TS");
    const pathEnd = errorLine.lastIndexOf("(", messageStart);
    return resolve(cwd, errorLine.slice(0, pathEnd));
}

function readBlockCountPath(stateKeyPath: string, stateDir: string): string {
    return getSessionStatePath(`typecheck-blocks-${basename(stateKeyPath)}`, stateDir);
}

function executeTypeCheck(cwd: string): SpawnSyncReturns<string> {
    const run = spawnSync("npx", ["tsc", "--noEmit", "--pretty", "false", "-p", "."], { cwd, encoding: "utf8" });
    if (run.error)
        throw run.error;
    return run;
}

function listErrorLines(stdout: string): string[] {
    const errorLines: string[] = [];
    const outputLines = stdout.split("\n");
    for (let i = 0; i < outputLines.length; i++) {
        const isErrorLine = outputLines[i].includes("error TS");
        if (isErrorLine)
            errorLines.push(outputLines[i]);
    }
    return errorLines;
}

function isOtherFileError(errorLine: string, cwd: string, editedTypeScriptFiles: Set<string>): boolean {
    const errorFilePath = readErrorFilePath(errorLine, cwd);
    return errorFilePath !== undefined && !editedTypeScriptFiles.has(errorFilePath);
}

function splitErrorLines(stdout: string, cwd: string, editedTypeScriptFiles: Set<string>): TypeCheckErrors {
    const errorLines = listErrorLines(stdout);
    const editedFileErrors: string[] = [];
    const otherFileErrors: string[] = [];
    for (let i = 0; i < errorLines.length; i++) {
        const isOtherFile = isOtherFileError(errorLines[i], cwd, editedTypeScriptFiles);
        if (isOtherFile)
            otherFileErrors.push(errorLines[i]);
        else
            editedFileErrors.push(errorLines[i]);
    }
    return { editedFileErrors, otherFileErrors };
}

export function readTypeCheckContext(input: StopInput, editedTypeScriptFiles: Set<string>, maxErrorLines: number): TypeCheckContext {
    const countPath = readBlockCountPath(getStateKeyPath(input), getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR"));
    const run = executeTypeCheck(input.cwd);
    const errors = splitErrorLines(run.stdout, input.cwd, editedTypeScriptFiles);
    return { ...errors, run, countPath, maxErrorLines };
}
