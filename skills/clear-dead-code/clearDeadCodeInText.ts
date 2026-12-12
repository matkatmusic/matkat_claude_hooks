import { listLineIndexesInsideStrings } from "../../comment-length-limiter/reflowStrings.ts";
import { listLineKinds } from "./commentLineKinds.ts";
import type { LineKind } from "./commentLineKinds.ts";
import { markCommentedOutBlocks } from "./commentedOutBlocks.ts";

function markRange(isRemoved: boolean[], firstIndex: number, lastIndex: number): number {
    let markedCount = 0;
    for (let index = firstIndex; index <= lastIndex; index++) {
        isRemoved[index] = true;
        markedCount++;
    }
    return markedCount;
}

function markRunCode(kinds: LineKind[], isRemoved: boolean[], runStart: number, runEnd: number): number {
    const isEmptyRun = runEnd === runStart;
    if (isEmptyRun)
        return 0;
    const lastCode = kinds.lastIndexOf("code", runEnd - 1);
    const hasCode = lastCode >= runStart;
    if (!hasCode)
        return 0;
    const firstCode = kinds.indexOf("code", runStart);
    return markRange(isRemoved, firstCode, lastCode);
}

function isRunOpenKind(kind: LineKind): boolean {
    const isCode = kind === "code";
    const isProse = kind === "prose";
    return isCode || isProse;
}

export function markCommentedCodeRuns(kinds: LineKind[], isRemoved: boolean[]): number {
    let removed = 0;
    let runStart = 0;
    for (let index = 0; index < kinds.length; index++) {
        const isRunOpen = isRunOpenKind(kinds[index]);
        if (isRunOpen)
            continue;
        removed += markRunCode(kinds, isRemoved, runStart, index);
        runStart = index + 1;
    }
    return removed;
}

export function listKeptLines(lines: string[], isRemoved: boolean[]): string[] {
    const kept: string[] = [];
    for (let index = 0; index < lines.length; index++) {
        if (!isRemoved[index])
            kept.push(lines[index]);
    }
    return kept;
}

export function clearDeadCode(source: string, isMermaid: boolean, path = ""): { text: string; removed: number } {
    const lines = source.split("\n");
    const lineIndexesInsideStrings = listLineIndexesInsideStrings(path, lines);
    const isRemoved = new Array<boolean>(lines.length).fill(false);
    const kinds = listLineKinds(lines, lineIndexesInsideStrings, isMermaid);
    let removed = markCommentedCodeRuns(kinds, isRemoved);
    if (!isMermaid)
        removed += markCommentedOutBlocks(lines, lineIndexesInsideStrings, isRemoved);
    const text = listKeptLines(lines, isRemoved).join("\n");
    const hasByteOrderMark = source.startsWith("﻿");
    const isMarkRemoved = hasByteOrderMark && isRemoved[0];
    return { text: isMarkRemoved ? `﻿${text}` : text, removed };
}
