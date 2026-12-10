import { getDividerPattern, getParagraphMarkPattern, isNewRunStart, isRunProse, joinBodies, readWordLimit, type Reflow } from "./commentText.ts";
import { buildReflowBlock } from "./reflowBlockComments.ts";
import { listLineIndexesInsideStrings } from "./reflowStrings.ts";
import { ResultCodeRegistry } from "./resultCodes.ts";

interface ReflowState {
    lines: string[];
    out: string[];
    runs: Reflow[];
    lineIndexesInsideStrings: Set<number>;
    wordLimit: number;
}

// `///` opts out.
function getCommentPattern(): RegExp {
    return /^(\s*)(\/\/)(?!\/) ?(.*)$/;
}

function isCommentEndingRun(next: RegExpMatchArray | null, indent: string, marker: string): boolean {
    if (!next)
        return true;
    const startsNewRun = isNewRunStart(next[3].trim()) === ResultCodeRegistry.STARTS_NEW_COMMENT_RUN;
    return next[1] !== indent || next[2] !== marker || startsNewRun;
}

function collectRunBodies(lines: string[], i: number, headBody: string, indent: string, marker: string): { bodies: string[]; end: number } {
    let end = i;
    const bodies: string[] = [headBody];
    while (end + 1 < lines.length) {
        const next = lines[end + 1].match(getCommentPattern());
        const endsRun = isCommentEndingRun(next, indent, marker);
        if (endsRun)
            break;
        const nextBody = next![3].trim();
        if (nextBody !== "")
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
    const { bodies, end } = collectRunBodies(state.lines, i, headText.trim(), indent, marker);
    const runIsProse = isRunProse(bodies) === ResultCodeRegistry.RUN_IS_PROSE;
    if (runIsProse)
        appendProseRun(state, i, end, bodies, indent, marker);
    else
        state.out.push(...state.lines.slice(i, end + 1));
    return end + 1;
}

function applyReflowFromHead(state: ReflowState, i: number): number {
    const head = state.lines[i].match(getCommentPattern());
    // A bare `//` or a `---- section ----` rule separates comments, it never starts one.
    const headBody = head ? head[3].trim() : "";
    const isDividerBody = getDividerPattern().test(headBody);
    const endsAtHead = !head || headBody === "" || isDividerBody;
    if (endsAtHead) {
        state.out.push(state.lines[i]);
        return i + 1;
    }
    return appendReflowedCommentRun(state, i, head!);
}

function applyReflowFromLine(state: ReflowState, i: number): number {
    const isInsideString = state.lineIndexesInsideStrings.has(i);
    if (isInsideString) {
        state.out.push(state.lines[i]);
        return i + 1;
    }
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
    const wordLimit = readWordLimit();
    const state: ReflowState = { lines, out: [], runs: [], lineIndexesInsideStrings, wordLimit };
    let i = 0;
    while (i < lines.length)
        i = applyReflowFromLine(state, i);
    return { text: state.out.join("\n"), runs: state.runs };
}
