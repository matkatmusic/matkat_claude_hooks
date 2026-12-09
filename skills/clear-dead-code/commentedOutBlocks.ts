import { isBodyCode } from "../../comment-length-limiter/commentText.ts";
import { ResultCodeRegistry } from "../../comment-length-limiter/resultCodes.ts";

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
        const isCode = isBodyCode(body) === ResultCodeRegistry.BODY_LOOKS_LIKE_CODE;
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
    const trimmedLine = lines[index].trim();
    const opensBlock = trimmedLine.startsWith("/*");
    const isJsDocStart = trimmedLine.startsWith("/**");
    const endsOnSameLine = trimmedLine.includes("*/");
    const isInsideString = lineIndexesInsideStrings.has(index);
    return opensBlock && !isJsDocStart && !endsOnSameLine && !isInsideString;
}

export function markCommentedOutBlocks(lines: string[], lineIndexesInsideStrings: Set<number>, isRemoved: boolean[]): number {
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
