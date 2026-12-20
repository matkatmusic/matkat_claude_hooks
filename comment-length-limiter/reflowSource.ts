// import { getDividerPattern, getParagraphMarkPattern, isNewRunStart, isRunProse, joinBodies, readWordLimit, type Reflow } from "./commentText.ts";
// import { ResultCodeRegistry } from "./resultCodes.ts";
import { isPythonFile } from "../debt-ratchet/debtPython.ts";
import { getDividerPattern, getParagraphMarkPattern, isJoinBlockedBetween, joinBodies, readWordLimit, type Reflow } from "./commentText.ts";
import { buildReflowBlock } from "./reflowBlockComments.ts";
// import { isNewRunBody, isProseRun, listPythonCommentLineIndexes, matchCommentLine } from "./reflowLanguage.ts";
import { containsPythonCodeLine, isNewRunBody,isProseRun, listPythonCodeLineIndexes, listPythonCommentLineIndexes, matchCommentLine } from "./reflowLanguage.ts";
import { listLineIndexesInsideStrings } from "./reflowStrings.ts";

interface ReflowState {
    lines: string[];
    out: string[];
    runs: Reflow[];
    lineIndexesInsideStrings: Set<number>;
    isPython: boolean;
    pythonCommentLineIndexes: Set<number>;
    pythonCodeLineIndexes: Set<number>;
    wordLimit: number;
}

// function isCommentEndingRun(next: RegExpMatchArray | null, indent: string, marker: string): boolean {
// function isCommentEndingRun(next: RegExpMatchArray | null, indent: string, marker: string, isPython: boolean): boolean {
function isCommentEndingRun(next: RegExpMatchArray | null, indent: string, marker: string, isPython: boolean, previousBody: string): boolean {
    if (!next)
        return true;
    const isIndented = indent !== "";
    if (isIndented)
        return true;
    const nextBody = next[3].trim();
    // const startsNewRun = isNewRunStart(next[3].trim()) === ResultCodeRegistry.STARTS_NEW_COMMENT_RUN;
    const startsNewRun = isNewRunBody(nextBody, isPython);
    // return next[1] !== indent || next[2] !== marker || startsNewRun;
    const isOtherComment = next[1] !== indent || next[2] !== marker;
    if (isOtherComment)
        return true;
    if (startsNewRun)
        return true;
    return isJoinBlockedBetween(previousBody, nextBody);
}

// function collectRunBodies(lines: string[], i: number, headBody: string, indent: string, marker: string): { bodies: string[]; end: number } {
function collectRunBodies(state: ReflowState, i: number, headBody: string, indent: string, marker: string): { bodies: string[]; end: number } {
    let end = i;
    const bodies: string[] = [headBody];
    // while (end + 1 < lines.length) {
    while (end + 1 < state.lines.length) {
        // const next = lines[end + 1].match(getCommentPattern());
        const next = matchCommentLine(state.lines[end + 1], state.isPython);
        // const endsRun = isCommentEndingRun(next, indent, marker);
        // const endsRun = isCommentEndingRun(next, indent, marker, state.isPython);
        const endsRun = isCommentEndingRun(next, indent, marker, state.isPython, bodies.at(-1)!);
        if (endsRun)
            break;
        const nextBody = next![3].trim();
        // if (nextBody !== "")
        //     bodies.push(nextBody);
        bodies.push(nextBody);
        end += 1;
    }
    return { bodies, end };
}

function appendProseRun(state: ReflowState, i: number, end: number, bodies: string[], indent: string, marker: string): void {
    const text = joinBodies(bodies);
    const words = text.split(/\s+/).length;
    const joined = bodies.length > 1;
    const capped = !getParagraphMarkPattern().test(bodies[0]);
    // An already-flat comment is only worth reporting when it busts the cap.
    const bustsCap = capped && words >= state.wordLimit;
    const isWorthReporting = joined || bustsCap;
    if (isWorthReporting)
        state.runs.push({ start: i + 1, end: end + 1, line: state.out.length + 1, words, joined, capped });
    state.out.push(`${indent}${marker} ${text}`);
}

function appendReflowedCommentRun(state: ReflowState, i: number, head: RegExpMatchArray): number {
    const [, indent, marker, headText] = head;
    // const { bodies, end } = collectRunBodies(state.lines, i, headText.trim(), indent, marker);
    const { bodies, end } = collectRunBodies(state, i, headText.trim(), indent, marker);
    // const runIsProse = isRunProse(bodies) === ResultCodeRegistry.RUN_IS_PROSE;
    const holdsParsedCode = containsPythonCodeLine(state.pythonCodeLineIndexes, i, end);
    // const runIsProse = isProseRun(bodies, state.isPython);
    const runIsProse = isProseRun(bodies, state.isPython) && !holdsParsedCode;
    if (runIsProse)
        appendProseRun(state, i, end, bodies, indent, marker);
    else
        state.out.push(...state.lines.slice(i, end + 1));
    return end + 1;
}

function appendUnchangedLine(state: ReflowState, i: number): number {
    state.out.push(state.lines[i]);
    return i + 1;
}

function applyReflowFromHead(state: ReflowState, i: number): number {
    // const head = state.lines[i].match(getCommentPattern());
    const head = matchCommentLine(state.lines[i], state.isPython);
    // A bare `//` or a `---- section ----` rule separates comments, it never starts one.
    const headBody = head ? head[3].trim() : "";
    const isDividerBody = getDividerPattern().test(headBody);
    const endsAtHead = !head || headBody === "" || isDividerBody;
    // if (endsAtHead) {
    //     state.out.push(state.lines[i]);
    //     return i + 1;
    // }
    if (endsAtHead)
        return appendUnchangedLine(state, i);
    return appendReflowedCommentRun(state, i, head!);
}

// A Python file has no block comment, and only the tokenizer knows which `#` line is a comment.
function applyReflowFromPythonLine(state: ReflowState, i: number): number {
    const isCommentLine = state.pythonCommentLineIndexes.has(i);
    if (isCommentLine)
        return applyReflowFromHead(state, i);
    return appendUnchangedLine(state, i);
}

function applyReflowFromLine(state: ReflowState, i: number): number {
    if (state.isPython)
        return applyReflowFromPythonLine(state, i);
    const isInsideString = state.lineIndexesInsideStrings.has(i);
    // if (isInsideString) {
    //     state.out.push(state.lines[i]);
    //     return i + 1;
    // }
    if (isInsideString)
        return appendUnchangedLine(state, i);
    const block = buildReflowBlock(state.lines, i, state.out.length);
    if (block) {
        state.out.push(...block.out);
        state.runs.push(...block.runs);
        return block.end + 1;
    }
    return applyReflowFromHead(state, i);
}

export function applyReflowToSource(source: string, path = ""): { text: string; runs: Reflow[] } {
    const lines = source.split("\n");
    const lineIndexesInsideStrings = listLineIndexesInsideStrings(path, lines);
    const isPython = isPythonFile(path);
    const pythonCommentLineIndexes = listPythonCommentLineIndexes(path, lines);
    const wordLimit = readWordLimit();
    // const state: ReflowState = { lines, out: [], runs: [], lineIndexesInsideStrings, wordLimit };
    const pythonCodeLineIndexes = listPythonCodeLineIndexes(lines, pythonCommentLineIndexes);
    // const state: ReflowState ={ lines, out: [], runs: [], lineIndexesInsideStrings, isPython, pythonCommentLineIndexes, wordLimit };
    const state: ReflowState ={ lines, out: [], runs: [], lineIndexesInsideStrings, isPython, pythonCommentLineIndexes, pythonCodeLineIndexes, wordLimit };
    let i = 0;
    while (i < lines.length)
        i = applyReflowFromLine(state, i);
    return { text: state.out.join("\n"), runs: state.runs };
}
