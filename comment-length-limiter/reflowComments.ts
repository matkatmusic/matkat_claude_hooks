// clang-format for `//` prose: rejoin wrapped comment runs onto one line, leaving commented-out code untouched.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
// import { dirname } from "node:path";
import { dirname, resolve } from "node:path";
import { isPythonFile, listUnparsedPythonPaths } from "../debt-ratchet/debtPython.ts";
import type { Reflow } from "./commentText.ts";
import { applyQuota } from "./reflowQuota.ts";
import { formatReflows, listOverCapLines, type FileReflow } from "./reflowReport.ts";
import { applyReflowToSource } from "./reflowSource.ts";
import { assertJoinKeepsParse } from "./reflowStrings.ts";
import { ResultCodeRegistry } from "./resultCodes.ts";

function isUnparsedPythonPath(path: string): boolean {
    const isPython = isPythonFile(path);
    if (isPython) {
        // ruff runs in its own folder, so a relative path must be made whole.
        const unparsedPaths = listUnparsedPythonPaths([resolve(path)]);
        return unparsedPaths.length > 0;
    }
    return false;
}

// An active tackle-tasks worktree has a sibling <worktree>.lease; the pipeline owns those files.
function isInsideLeasedWorktree(path: string): boolean {
    for (let dir = dirname(path); dir !== dirname(dir); dir = dirname(dir)) {
        const hasLease = existsSync(`${dir}.lease`);
        if (hasLease)
            return true;
    }
    return false;
}

function isSkippedPath(path: string): boolean {
    // Markdown prose is not comments; reflowing it mangles plans and docs.
    const isMarkdown = path.endsWith(".md");
    if (isMarkdown)
        return true;
    const isUnparsed = isUnparsedPythonPath(path);
    if (isUnparsed)
        return true;
    return isInsideLeasedWorktree(path);
}

export function applyReflowToFile(path: string, shouldWrite = true): Reflow[] {
    const isSkipped = isSkippedPath(path);
    if (isSkipped)
        return [];
    const source = readFileSync(path, "utf8");
    const { text, runs } = applyReflowToSource(source, path);
    const needsWrite = shouldWrite && runs.length > 0 && text !== source;
    if (needsWrite) {
        assertJoinKeepsParse(path, source, text);
        writeFileSync(path, text);
    }
    return runs;
}

function collectReflowedFiles(files: FileReflow[]): FileReflow[] {
    const reflowed: FileReflow[] = [];
    for (const file of files) {
        if (file.runs.length > 0)
            reflowed.push(file);
    }
    return reflowed;
}

function containsJoinedRun(files: FileReflow[]): boolean {
    for (const file of files) {
        for (const run of file.runs) {
            if (run.joined)
                return true;
        }
    }
    return false;
}

function collectOverCapFiles(reflowed: FileReflow[], sessionId?: string): { path: string; lines: number[] }[] {
    let overCap: { path: string; lines: number[] }[] = [];
    for (const file of reflowed) {
        const overCapFile = listOverCapLines(file);
        if (overCapFile.lines.length > 0)
            overCap.push(overCapFile);
    }
    if (sessionId)
        overCap = applyQuota(sessionId, overCap);
    return overCap;
}

function writeReflowOutput(hookEventName: string, overCap: { path: string; lines: number[] }[], reason: string): void {
    const output = overCap.length > 0
        ? { decision: "block", reason }
        : { hookSpecificOutput: { hookEventName, additionalContext: reason } };
    process.stdout.write(`${JSON.stringify(output)}\n`);
}

// Blocks on over-cap comments; with a sessionId the quota silences already-seen debt after one fix.
export function emitReflows(hookEventName: string, files: FileReflow[], maxRewrites: string, sessionId?: string): number {
    const reflowed = collectReflowedFiles(files);
    if (reflowed.length === 0)
        return ResultCodeRegistry.REFLOW_NOT_EMITTED;
    const overCap = collectOverCapFiles(reflowed, sessionId);
    if (overCap.length === 0) {
        const joined = containsJoinedRun(reflowed);
        if (!joined)
            return ResultCodeRegistry.REFLOW_NOT_EMITTED;
    }
    const reason = formatReflows(reflowed, overCap, maxRewrites);
    writeReflowOutput(hookEventName, overCap, reason);
    return ResultCodeRegistry.REFLOW_EMITTED;
}
