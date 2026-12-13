import { isPythonFile } from "../debt-ratchet/debtPython.ts";
import { listPythonLineKinds } from "../skills/clear-dead-code/clearPythonDeadCode.ts";
import { listPythonCodeLines, listPythonRuns } from "../skills/clear-dead-code/listPythonCodeLines.ts";
import { isNewRunStart, isRunProse } from "./commentText.ts";
import { getPythonCommentPattern, isNewPythonRunStart, isPythonRunProse, listPythonCommentLines } from "./pythonCommentText.ts";
import { ResultCodeRegistry } from "./resultCodes.ts";

// `///` opts out.
function getCommentPattern(): RegExp {
    return /^(\s*)(\/\/)(?!\/) ?(.*)$/;
}

export function matchCommentLine(line: string, isPython: boolean): RegExpMatchArray | null {
    const pattern = isPython ? getPythonCommentPattern() : getCommentPattern();
    return line.match(pattern);
}

export function isNewRunBody(body: string, isPython: boolean): boolean {
    if (isPython)
        return isNewPythonRunStart(body);
    return isNewRunStart(body) === ResultCodeRegistry.STARTS_NEW_COMMENT_RUN;
}

export function isProseRun(bodies: string[], isPython: boolean): boolean {
    if (isPython)
        return isPythonRunProse(bodies);
    return isRunProse(bodies) === ResultCodeRegistry.RUN_IS_PROSE;
}

function containsHashCandidate(lines: string[]): boolean {
    for (const line of lines) {
        const isHashCandidate = /^\s*#/.test(line);
        if (isHashCandidate)
            return true;
    }
    return false;
}

export function listPythonCommentLineIndexes(path: string, lines: string[]): Set<number> {
    const isPython = isPythonFile(path);
    if (!isPython)
        return new Set<number>();
    const hasCommentCandidate = containsHashCandidate(lines);
    if (!hasCommentCandidate)
        return new Set<number>();
    return new Set(listPythonCommentLines(lines.join("\n")).commentLineIndexes);
}

export function listPythonCodeLineIndexes(lines: string[], commentLineIndexes: Set<number>): Set<number> {
    const runs = listPythonRuns(listPythonLineKinds(lines, commentLineIndexes));
    const hasNoRun = runs.length === 0;
    if (hasNoRun)
        return new Set<number>();
    return new Set(listPythonCodeLines(lines.join("\n"), runs));
}

export function containsPythonCodeLine(codeLineIndexes: Set<number>, start: number, end: number): boolean {
    for (let index = start; index <= end; index++) {
        const isCodeLine = codeLineIndexes.has(index);
        if (isCodeLine)
            return true;
    }
    return false;
}
