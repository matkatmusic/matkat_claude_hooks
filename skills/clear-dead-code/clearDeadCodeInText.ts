import { isBodyCode } from "../../comment-length-limiter/commentText.ts";
import { listLineIndexesInsideStrings } from "../../comment-length-limiter/reflowStrings.ts";
import { BODY_LOOKS_LIKE_CODE } from "../../comment-length-limiter/resultCodes.ts";

type LineKind = "other" | "splitter" | "code" | "prose";

function isSlashComment(line: string): boolean {
    return /^\s*\/\/(?!\/)/.test(line);
}

function isPercentComment(line: string): boolean {
    return /^\s*%%/.test(line);
}

function isMermaidDirective(line: string): boolean {
    return /^\s*%%\{/.test(line);
}

function isNeverCode(body: string): boolean {
    return /^(eslint-|@ts-|prettier-|ponytail:)/.test(body);
}

function hasMermaidLink(body: string): boolean {
    return /(-->|---|-\.->|==>|--o|--x)/.test(body);
}

function hasMermaidKeyword(body: string): boolean {
    return /^((subgraph|end|classDef|linkStyle|flowchart|graph)\b|(class|style|click) )/.test(body);
}

function isMermaidNode(body: string): boolean {
    return /^[\w-]+\s*[[({>]/.test(body);
}

function isMermaidCode(body: string): boolean {
    const hasLink = hasMermaidLink(body);
    const hasKeyword = hasMermaidKeyword(body);
    const isNode = isMermaidNode(body);
    return hasLink || hasKeyword || isNode;
}

function isCommentLine(line: string, isMermaid: boolean): boolean {
    if (isMermaid)
        return isPercentComment(line);
    return isSlashComment(line);
}

function isCodeBody(body: string, isMermaid: boolean): boolean {
    if (isMermaid)
        return isMermaidCode(body);
    return isBodyCode(body) === BODY_LOOKS_LIKE_CODE;
}

function findCommentLineKind(line: string, isMermaid: boolean): LineKind {
    const body = line.replace(/^\s*(\/\/|%%)/, "").trim();
    const isBlank = body === "";
    if (isBlank)
        return "prose";
    const isNeverCodeBody = isNeverCode(body);
    if (isNeverCodeBody)
        return "splitter";
    const isCode = isCodeBody(body, isMermaid);
    return isCode ? "code" : "prose";
}

function findLineKind(line: string, isMermaid: boolean): LineKind {
    const isDirective = isMermaidDirective(line);
    const isMermaidDirectiveLine = isMermaid && isDirective;
    if (isMermaidDirectiveLine)
        return "other";
    const isComment = isCommentLine(line, isMermaid);
    if (!isComment)
        return "other";
    return findCommentLineKind(line, isMermaid);
}

function findLineKindAtIndex(lines: string[], index: number, lineIndexesInsideStrings: Set<number>, isMermaid: boolean): LineKind {
    const isInsideLines = index < lines.length;
    const isInsideString = lineIndexesInsideStrings.has(index);
    const isCommentCandidate = isInsideLines && !isInsideString;
    if (!isCommentCandidate)
        return "other";
    return findLineKind(lines[index], isMermaid);
}

function listLineKinds(lines: string[], lineIndexesInsideStrings: Set<number>, isMermaid: boolean): LineKind[] {
    const kinds: LineKind[] = [];
    for (let index = 0; index <= lines.length; index++)
        kinds.push(findLineKindAtIndex(lines, index, lineIndexesInsideStrings, isMermaid));
    return kinds;
}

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

function markCommentedCodeRuns(kinds: LineKind[], isRemoved: boolean[]): number {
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

function findBlockEnd(lines: string[], blockStart: number): number {
    let blockEnd = blockStart + 1;
    while (blockEnd < lines.length) {
        const isBlockEndLine = lines[blockEnd].trim() === "*/";
        if (isBlockEndLine)
            break;
        blockEnd++;
    }
    return blockEnd;
}

function readBlockBody(line: string): string {
    const trimmedLine = line.trim();
    const withoutSlashes = trimmedLine.replace(/^\/\//, "");
    return withoutSlashes.trim();
}

function listBlockBodies(lines: string[], blockStart: number, blockEnd: number): string[] {
    const bodies: string[] = [];
    for (let bodyIndex = blockStart + 1; bodyIndex < blockEnd; bodyIndex++) {
        const body = readBlockBody(lines[bodyIndex]);
        const isEmptyBody = body === "";
        if (!isEmptyBody)
            bodies.push(body);
    }
    return bodies;
}

function isBlockMostlyCode(bodies: string[]): boolean {
    let codeCount = 0;
    for (const body of bodies) {
        const isCode = isBodyCode(body) === BODY_LOOKS_LIKE_CODE;
        if (isCode)
            codeCount++;
    }
    return codeCount * 2 > bodies.length;
}

function markBlockLines(isRemoved: boolean[], blockStart: number, blockEnd: number): number {
    let removed = 0;
    for (let removeIndex = blockStart; removeIndex <= blockEnd; removeIndex++) {
        const isAlreadyRemoved = isRemoved[removeIndex];
        if (isAlreadyRemoved)
            continue;
        isRemoved[removeIndex] = true;
        removed++;
    }
    return removed;
}

function markBlockIfMostlyCode(lines: string[], blockStart: number, blockEnd: number, isRemoved: boolean[]): number {
    const hasBlockEnd = blockEnd < lines.length;
    if (!hasBlockEnd)
        return 0;
    const bodies = listBlockBodies(lines, blockStart, blockEnd);
    const isMostlyCode = isBlockMostlyCode(bodies);
    if (!isMostlyCode)
        return 0;
    return markBlockLines(isRemoved, blockStart, blockEnd);
}

function isBlockCommentStart(lines: string[], index: number, lineIndexesInsideStrings: Set<number>): boolean {
    const isBlockStart = lines[index].trim() === "/*";
    const isInsideString = lineIndexesInsideStrings.has(index);
    return isBlockStart && !isInsideString;
}

function markCommentedOutBlocks(lines: string[], lineIndexesInsideStrings: Set<number>, isRemoved: boolean[]): number {
    let removed = 0;
    for (let blockStart = 0; blockStart < lines.length; blockStart++) {
        const isBlockStart = isBlockCommentStart(lines, blockStart, lineIndexesInsideStrings);
        if (!isBlockStart)
            continue;
        const blockEnd = findBlockEnd(lines, blockStart);
        removed += markBlockIfMostlyCode(lines, blockStart, blockEnd, isRemoved);
        blockStart = blockEnd;
    }
    return removed;
}

function listKeptLines(lines: string[], isRemoved: boolean[]): string[] {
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
    const kept = listKeptLines(lines, isRemoved);
    return { text: kept.join("\n"), removed };
}
