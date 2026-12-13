import { isUtf8 } from "node:buffer";
import { readFileSync } from "node:fs";
import { getPythonCommentPattern, isNewPythonRunStart, executePythonCommentScript } from "../../comment-length-limiter/pythonCommentText.ts";
import { listPythonCodeLines, listPythonRuns } from "./listPythonCodeLines.ts";
import type { PythonComments } from "../../comment-length-limiter/pythonCommentText.ts";
import { listKeptLines, markCommentedCodeRuns } from "./clearDeadCodeInText.ts";
import type { LineKind } from "./commentLineKinds.ts";
import { hidePythonScriptBlocks } from "./pythonScriptBlocks.ts";

interface ClearedSource {
    text: string; removed: number;
}

function isNeverPythonCode(body: string): boolean {
    const startsNewRun = isNewPythonRunStart(body);
    const isToolNote = /^(TODO|FIXME|coding[=:]|vim:)/.test(body);
    return startsNewRun || isToolNote;
}

// Off since task 736: listPythonCodeLines.py asks the Python parser instead of word shapes.
// function isPythonKeyword(word: string): boolean {
//     return /^(False|None|True|and|as|assert|async|await|break|case|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|match|nonlocal|not|or|pass|raise|return|try|type|while|with|yield)$/.test(word);
// }
//
// // Python has no two plain words side by side, so such a line is a sentence.
// function containsTwoPlainWords(body: string): boolean {
//     const code = body.replace(/"[^"]*"|'[^']*'/g, "\"\"").replace(/#.*$/, "");
//     const wordPairs = code.matchAll(/(\w+)\s+(?=(\w+))/g);
//     for (const [, leftWord, rightWord] of wordPairs) {
//         const hasKeyword = isPythonKeyword(leftWord) || isPythonKeyword(rightWord);
//         if (!hasKeyword)
//             return true;
//     }
//     return false;
// }
//
// // The S3-7 shapes are made for the joiner. This tool removes lines, so a sentence stays.
// function isRemovablePythonCode(body: string): boolean {
//     const startsWithLabel = /^[A-Z][A-Za-z]*:\s/.test(body);
//     if (startsWithLabel)
//         return false;
//     const isSentence = containsTwoPlainWords(body);
//     if (isSentence)
//         return false;
//     const isForLine = /^for\b/.test(body);
//     const hasInWord = /\bin\b/.test(body);
//     const isTextForLine = isForLine && !hasInWord;
//     if (isTextForLine)
//         return false;
//     return isPythonBodyCode(body);
// }

function findPythonLineKind(line: string): LineKind {
    const match = getPythonCommentPattern().exec(line.trimEnd());
    if (!match)
        return "other";
    const body = match[3].trim();
    const isNeverCodeBody = isNeverPythonCode(body);
    return isNeverCodeBody ? "splitter" : "prose";
}

// The extra last "other" entry closes the last run.
export function listPythonLineKinds(lines: string[], commentLineIndexes: Set<number>): LineKind[] {
    const kinds: LineKind[] = [];
    for (let index = 0; index <= lines.length; index++) {
        const isComment = commentLineIndexes.has(index);
        kinds.push(isComment ? findPythonLineKind(lines[index]) : "other");
    }
    hidePythonScriptBlocks(lines, kinds);
    return kinds;
}

function markPythonCodeKinds(source: string, kinds: LineKind[]): void {
    const codeLineIndexes = listPythonCodeLines(source, listPythonRuns(kinds));
    for (const index of codeLineIndexes)
        kinds[index] = "code";
}

function removePythonCommentedCode(source: string, comments: PythonComments): ClearedSource {
    const lines = source.split("\n");
    const kinds = listPythonLineKinds(lines, new Set(comments.commentLineIndexes));
    markPythonCodeKinds(source, kinds);
    const isRemoved = new Array<boolean>(lines.length).fill(false);
    const removed = markCommentedCodeRuns(kinds, isRemoved);
    const text = listKeptLines(lines, isRemoved).join("\n");
    const hasByteOrderMark = source.startsWith("﻿");
    const isMarkRemoved = hasByteOrderMark && isRemoved[0];
    return { text: isMarkRemoved ? `﻿${text}` : text, removed };
}

// Gives null for a source that does not parse. Each other fault throws.
function readParsedPythonComments(source: string): PythonComments | null {
    const result = executePythonCommentScript(source);
    const isFailed = result.status !== 0;
    if (!isFailed)
        return JSON.parse(result.stdout);
    const isSyntaxFault = /^(SyntaxError|IndentationError|TabError):/m.test(result.stderr);
    if (isSyntaxFault)
        return null;
    throw new Error(result.stderr);
}

function getUnchangedSource(path: string, text: string, reason: string): ClearedSource {
    console.log(`${path}: not changed: ${reason}`);
    return { text, removed: 0 };
}

function clearParsedPythonSource(path: string, source: string, comments: PythonComments): ClearedSource {
    const cleared = removePythonCommentedCode(source, comments);
    const isUnchanged = cleared.removed === 0;
    if (isUnchanged)
        return cleared;
    const after = readParsedPythonComments(cleared.text);
    const isSameCode = after?.tree === comments.tree;
    if (!isSameCode)
        return getUnchangedSource(path, source, "the removal changes the code");
    return cleared;
}

export function clearPythonDeadCode(path: string): ClearedSource {
    const bytes = readFileSync(path);
    const source = bytes.toString("utf8");
    const isUtf8File = isUtf8(bytes);
    if (!isUtf8File)
        return getUnchangedSource(path, source, "the file is not UTF-8");
    const hasCommentCandidate = /^\s*#/m.test(source);
    if (!hasCommentCandidate)
        return { text: source, removed: 0 };
    const comments = readParsedPythonComments(source);
    if (!comments)
        return getUnchangedSource(path, source, "the file does not parse");
    return clearParsedPythonSource(path, source, comments);
}
