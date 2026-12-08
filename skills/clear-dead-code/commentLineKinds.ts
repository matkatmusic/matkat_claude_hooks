import { isBodyCode } from "../../comment-length-limiter/commentText.ts";
import { ResultCodeRegistry } from "../../comment-length-limiter/resultCodes.ts";

export type LineKind = "other" | "splitter" | "code" | "prose";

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

function containsMermaidLink(body: string): boolean {
    return /(-->|---|-\.->|==>|--o|--x)/.test(body);
}

function containsMermaidKeyword(body: string): boolean {
    return /^((subgraph|end|classDef|linkStyle|flowchart|graph)\b|(class|style|click) )/.test(body);
}

function isMermaidNode(body: string): boolean {
    return /^[\w-]+\s*[[({>]/.test(body);
}

function isMermaidCode(body: string): boolean {
    const hasLink = containsMermaidLink(body);
    const hasKeyword = containsMermaidKeyword(body);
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
    return isBodyCode(body) === ResultCodeRegistry.BODY_LOOKS_LIKE_CODE;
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

export function listLineKinds(lines: string[], lineIndexesInsideStrings: Set<number>, isMermaid: boolean): LineKind[] {
    const kinds: LineKind[] = [];
    for (let index = 0; index <= lines.length; index++)
        kinds.push(findLineKindAtIndex(lines, index, lineIndexesInsideStrings, isMermaid));
    return kinds;
}
