#!/usr/bin/env bun
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { getSetting } from "../shared/settings.ts";
import { listEditedTypeScriptFiles, readStopInput } from "./typecheckEditedFiles.ts";
import { readTypeCheckContext } from "./typecheckContext.ts";
import type { TypeCheckContext } from "./typecheckContext.ts";
// Stop/SubagentStop: blocks the stop while tsc reports type errors in TypeScript files edited this turn.

// const maxBlocksInARow = 3;

function getMaxBlocksInARow(): number {
    return 3;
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
    const didTscFailToStart = isTscFailedToStart(context);
    if (didTscFailToStart)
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
