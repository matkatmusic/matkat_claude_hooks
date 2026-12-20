import { getDispatcherDirectory, getValues, readSettings } from "../shared/settings.ts";
import { ResultCodeRegistry } from "./resultCodes.ts";

function getMachineDirectivePattern(): RegExp {
    return /^(eslint-|@ts-|prettier-|biome-|#region|#endregion|c8 |istanbul |v8 )/;
}

// Joined like prose, but exempt from the word cap.
export function getParagraphMarkPattern(): RegExp {
    return /^ponytail:/;
}

// `---- section ----`: hand-formatted, passed through verbatim.
export function getDividerPattern(): RegExp {
    return /^[-=*_#]{3,}/;
}

function getKeywordPattern(): RegExp {
    return /^(const|let|var|function|if|else|for|while|do|return|import|export|class|await|try|catch|switch|case|throw|new|type|interface)(?=[\s;({]|$)/;
}

export function readWordLimit(): number {
    const text = getValues(readSettings(getDispatcherDirectory()), "commentLengthLimiter").CLAUDE_HOOKS_REFLOW_WORD_LIMIT;
    const isPositiveWholeNumber = /^[1-9]\d*$/.test(text);
    if (!isPositiveWholeNumber)
        throw new Error(`CLAUDE_HOOKS_REFLOW_WORD_LIMIT in values.commentLengthLimiter must be a whole number of 1 or more, got: ${text}`);
    return Number(text);
}

export interface Reflow {
    start: number; end: number; line: number; words: number; joined: boolean; capped: boolean;
}

function isBodyShapedLikeCode(body: string): boolean {
    const endsWithBraceOrArrow = /[{}]$|=>$/.test(body);
    const startsWithCloser = /^[)}\]]/.test(body);
    const startsWithMarkup = /^<[/!a-zA-Z]/.test(body); // commented-out markup
    const isNameList = /^[\w.$]+(\s*,\s*[\w.$]+)+,$/.test(body);
    return endsWithBraceOrArrow || startsWithCloser || startsWithMarkup || isNameList;
}

function isBodyKeywordCode(body: string): boolean {
    const startsWithKeyword = getKeywordPattern().test(body);
    const startsWithCall = /^\w+\s*\(/.test(body);
    const endsWithPunctuation = /[;{,:]$/.test(body);
    const isKeywordStatement = startsWithKeyword && (startsWithCall || endsWithPunctuation);
    const isDeclaration = /^(const|let|var)\s+[\w$]+\s*=/.test(body);
    const isAwaitCall = /^await\s+[\w.$]+\(/.test(body);
    const isReturnValue = /^return\s+([\w.$]+(\(.*\))?|"[^"]*"|'[^']*'|`[^`]*`)$/.test(body);
    const isImport = /^import\s+(.+\s+from\s+)?["'][^"']+["']$/.test(body);
    const isExportDeclaration = /^export\s+(const|let|var|function|class|default|\{)/.test(body);
    return isKeywordStatement || isDeclaration || isAwaitCall || isReturnValue || isImport || isExportDeclaration;
}

function isBodyAssignmentOrCall(body: string): boolean {
    const isAssignment = /^[\w.$]+\s*[:=].*[,;:{]$/.test(body);
    const isCall = /^[\w.$]+\(.*[;,){]$/.test(body);
    const isIndexedCall = /^[\w.$]+\[[^\]]*\][!?]?\.?\(.*\);$/.test(body);
    const isAssignmentOrCall = isAssignment || isCall;
    return isAssignmentOrCall || isIndexedCall;
}

// Trailing `;` and `)` are left out: wrapped prose ends lines that way too.
export function isBodyCode(body: string): number {
    const isShapedLikeCode = isBodyShapedLikeCode(body);
    const isKeywordCode = isBodyKeywordCode(body);
    const isAssignmentOrCall = isBodyAssignmentOrCall(body);
    const isCode = isShapedLikeCode || isKeywordCode || isAssignmentOrCall;
    return isCode ? ResultCodeRegistry.BODY_LOOKS_LIKE_CODE : ResultCodeRegistry.BODY_LOOKS_LIKE_PROSE;
}

// A directive begins a new comment instead of poisoning the run above it.
export function isNewRunStart(body: string): number {
    const isDivider = getDividerPattern().test(body);
    const isDirective = getMachineDirectivePattern().test(body);
    const isParagraphMark = getParagraphMarkPattern().test(body);
    const startsNewRun = isDivider || isDirective || isParagraphMark;
    return startsNewRun ? ResultCodeRegistry.STARTS_NEW_COMMENT_RUN : ResultCodeRegistry.CONTINUES_COMMENT_RUN;
}

// "e.g." and "..." at a line end continue the sentence.
export function isSentenceEnd(body: string): boolean {
    const hasEndMark = /[.!?]["')\]]?$/.test(body);
    const endsWithEllipsis = /\.\.\.["')\]]?$/.test(body);
    const endsWithAbbreviation = /\b(e\.g|i\.e)\.["')\]]?$/i.test(body);
    return hasEndMark && !endsWithEllipsis && !endsWithAbbreviation;
}

// A label is one to three words that start with a capital letter and end in a colon: "Scenario:", "Test action:".
function getLabelStartPattern(): RegExp {
    return /^[A-Z][\w-]*( [\w-]+){0,2}:(\s|$)/;
}

function getListItemPattern(): RegExp {
    return /^([-*•]|\d+[.)]|[a-z][.)])\s/;
}

export function isJoinBlockedBetween(previousBody: string, nextBody: string): boolean {
    const nextIsEmpty = nextBody === "";
    if (nextIsEmpty)
        return true;
    const nextIsListItem = getListItemPattern().test(nextBody);
    if (nextIsListItem)
        return true;
    const nextStartsLabel = getLabelStartPattern().test(nextBody);
    if (nextStartsLabel)
        return true;
    const previousStartsLabel = getLabelStartPattern().test(previousBody);
    if (previousStartsLabel)
        return true;
    const previousEndsWithColon = previousBody.endsWith(":");
    if (previousEndsWithColon)
        return true;
    return isSentenceEnd(previousBody);
}

// Two spaces after a sentence-ending line, one space otherwise.
export function joinBodies(bodies: string[]): string {
    let joinedText = bodies[0];
    for (let n = 1; n < bodies.length; n += 1) {
        // const endsSentence = /[.!?]["')\]]?$/.test(joinedText);
        const endsSentence = isSentenceEnd(joinedText);
        joinedText += (endsSentence ? "  " : " ") + bodies[n];
    }
    return joinedText;
}

export function isRunProse(bodies: string[]): number {
    if (bodies.length === 0)
        return ResultCodeRegistry.RUN_IS_NOT_PROSE;
    const startsWithDirective = getMachineDirectivePattern().test(bodies[0]);
    if (startsWithDirective)
        return ResultCodeRegistry.RUN_IS_NOT_PROSE;
    for (const body of bodies) {
        const bodyIsCode = isBodyCode(body) !== ResultCodeRegistry.BODY_LOOKS_LIKE_PROSE;
        if (bodyIsCode)
            return ResultCodeRegistry.RUN_IS_NOT_PROSE;
    }
    return ResultCodeRegistry.RUN_IS_PROSE;
}
