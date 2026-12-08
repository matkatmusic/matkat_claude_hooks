#!/usr/bin/env bun
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, basename, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { findEditedFilePaths } from "../shared/debtTranscript.ts";
import { findSubagentEditedFilePaths } from "../shared/debtSubagentTranscript.ts";
import { getSetting } from "../shared/settings.ts";
import { getSessionStatePath } from "../shared/sessionState.ts";
// Stop/SubagentStop: blocks the stop while tsc reports type errors in TypeScript files edited this turn.

// const typeScriptExtensions = [".ts", ".tsx", ".mts", ".cts"];
// const maxBlocksInARow = 3;

interface StopInput {
    readonly cwd: string;
    readonly transcript_path: string;
    readonly agent_transcript_path?: string;
    readonly settings?: Record<string, string>;
}

interface TypeCheckErrors {
    editedFileErrors: string[];
    otherFileErrors: string[];
}

interface TypeCheckContext extends TypeCheckErrors {
    run: SpawnSyncReturns<string>;
    countPath: string;
    maxErrorLines: number;
}

function getTypeScriptExtensions(): string[] {
    return [".ts", ".tsx", ".mts", ".cts"];
}

function getMaxBlocksInARow(): number {
    return 3;
}

function isTypeScriptFile(path: string): boolean {
    const typeScriptExtensions = getTypeScriptExtensions();
    for (let i = 0; i < typeScriptExtensions.length; i++) {
        const hasExtension = path.endsWith(typeScriptExtensions[i]);
        if (hasExtension)
            return true;
    }
    return false;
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

function readBlockCount(countPath: string): number {
    const hasCountFile = existsSync(countPath);
    if (!hasCountFile)
        return 0;
    return Number(readFileSync(countPath, "utf8"));
}

function writeBlockCount(countPath: string, count: number): void {
    mkdirSync(dirname(countPath), { recursive: true });
    writeFileSync(countPath, String(count));
}

function printStopResult(result: object): void {
    console.log(JSON.stringify(result));
}

function readStopInput(): StopInput {
    return JSON.parse(readFileSync(0, "utf8"));
}

function listSubagentEditedFiles(agentTranscriptPath: string): string[] {
    const hasAgentTranscript = existsSync(agentTranscriptPath);
    if (!hasAgentTranscript)
        process.exit(0);
    const agentTranscript = readFileSync(agentTranscriptPath, "utf8");
    return findEditedFilePaths(agentTranscript).files;
}

function listSubagentFilesOfTurn(transcriptPath: string, turnStartTimestamp: string): string[] {
    const transcriptDir = dirname(transcriptPath);
    const sessionId = basename(transcriptPath, ".jsonl");
    const subagentsDir = join(transcriptDir, sessionId, "subagents");
    return findSubagentEditedFilePaths(subagentsDir, turnStartTimestamp);
}

function listMainEditedFiles(transcriptPath: string): string[] {
    const transcript = readFileSync(transcriptPath, "utf8");
    const turn = findEditedFilePaths(transcript);
    const files = turn.files;
    const turnStartTimestamp = turn.turnStartTimestamp;
    if (turnStartTimestamp === undefined)
        return files;
    const subagentFiles = listSubagentFilesOfTurn(transcriptPath, turnStartTimestamp);
    for (let i = 0; i < subagentFiles.length; i++)
        files.push(subagentFiles[i]);
    return files;
}

function listEditedFilePaths(input: StopInput): string[] {
    if (typeof input.agent_transcript_path === "string")
        return listSubagentEditedFiles(input.agent_transcript_path);
    return listMainEditedFiles(input.transcript_path);
}

function listEditedTypeScriptFiles(input: StopInput): Set<string> {
    const files = listEditedFilePaths(input);
    const editedTypeScriptFiles = new Set<string>();
    for (let i = 0; i < files.length; i++) {
        const isTypeScript = isTypeScriptFile(files[i]);
        if (isTypeScript)
            editedTypeScriptFiles.add(resolve(input.cwd, files[i]));
    }
    return editedTypeScriptFiles;
}

function getStateKeyPath(input: StopInput): string {
    if (typeof input.agent_transcript_path === "string")
        return input.agent_transcript_path;
    return input.transcript_path;
}

function runTypeCheck(cwd: string): SpawnSyncReturns<string> {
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

function readTypeCheckContext(input: StopInput, editedTypeScriptFiles: Set<string>, maxErrorLines: number): TypeCheckContext {
    const countPath = readBlockCountPath(getStateKeyPath(input), getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR"));
    const run = runTypeCheck(input.cwd);
    const errors = splitErrorLines(run.stdout, input.cwd, editedTypeScriptFiles);
    return { ...errors, run, countPath, maxErrorLines };
}

function countTotalErrors(context: TypeCheckContext): number {
    return context.editedFileErrors.length + context.otherFileErrors.length;
}

function isTscFailedToStart(context: TypeCheckContext): boolean {
    return context.run.status !== 0 && countTotalErrors(context) === 0;
}

function getSummaryLine(context: TypeCheckContext): string {
    return `tsc found ${countTotalErrors(context)} errors: ${context.editedFileErrors.length} in files edited this turn, ${context.otherFileErrors.length} in other files.`;
}

function getOtherNote(context: TypeCheckContext): string {
    return `Errors in files you did not edit (note only, do not fix):\n${context.otherFileErrors.slice(0, context.maxErrorLines).join("\n")}`;
}

function printPassingResult(context: TypeCheckContext): void {
    writeBlockCount(context.countPath, 0);
    const hasOtherFileErrors = context.otherFileErrors.length > 0;
    if (hasOtherFileErrors)
        printStopResult({ systemMessage: `${getSummaryLine(context)}\n${getOtherNote(context)}` });
}

function getBlockReason(context: TypeCheckContext): string {
    if (isTscFailedToStart(context))
        return `TSC FAILED TO START. Exit status ${context.run.status}. The type check did not run.\nstderr:\n${context.run.stderr}\nstdout:\n${context.run.stdout}`;
    let reason = `Type errors remain in files you edited. Fix every error below before you stop.\n${getSummaryLine(context)}\n${context.editedFileErrors.slice(0, context.maxErrorLines).join("\n")}`;
    const hasOtherFileErrors = context.otherFileErrors.length > 0;
    if (hasOtherFileErrors)
        reason += `\n${getOtherNote(context)}`;
    return reason;
}

function printBlockingResult(context: TypeCheckContext): void {
    const reason = getBlockReason(context);
    const blocksSoFar = readBlockCount(context.countPath);
    const blockLimitReached = blocksSoFar >= getMaxBlocksInARow();
    if (blockLimitReached) {
        printStopResult({ systemMessage: `The hook already blocked ${blocksSoFar} times and now lets the stop pass. Last result:\n${reason}` });
        return;
    }
    writeBlockCount(context.countPath, blocksSoFar + 1);
    printStopResult({ decision: "block", reason });
}

function printTypeCheckResult(context: TypeCheckContext): void {
    const hasEditedFileErrors = context.editedFileErrors.length > 0;
    const mustBlock = hasEditedFileErrors || isTscFailedToStart(context);
    if (mustBlock)
        printBlockingResult(context);
    else
        printPassingResult(context);
}

function main(): void {
    const input = readStopInput();
    const maxErrorLines = Number(getSetting(input, "CLAUDE_HOOKS_TYPECHECK_MAX_ERROR_LINES"));
    const hasTsconfig = existsSync(`${input.cwd}/tsconfig.json`);
    if (!hasTsconfig)
        process.exit(0);
    const editedTypeScriptFiles = listEditedTypeScriptFiles(input);
    const editedNothingTypeScript = editedTypeScriptFiles.size === 0;
    if (editedNothingTypeScript)
        process.exit(0);
    const context = readTypeCheckContext(input, editedTypeScriptFiles, maxErrorLines);
    printTypeCheckResult(context);
}

if (import.meta.main) {
    main();
}
