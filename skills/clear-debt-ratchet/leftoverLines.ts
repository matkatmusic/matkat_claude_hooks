// Lists the lines that still name an old file.
import { listCommentRanges, hideRanges } from "./commentRanges.ts";

// True for "name.ts", "name.js" and "/name" of an old file. One set lookup for each word.
function containsOldName(line: string, oldStems: Set<string>): boolean {
    const extension = /\.(ts|js)$/;
    for (const [word] of line.matchAll(/\/?[\w-]+(?:\.[\w-]+)*/g)) {
        const hasSlash = word.startsWith("/");
        const name = hasSlash ? word.slice(1) : word;
        const stem = name.replace(extension, "");
        const isFileText = hasSlash || stem !== name;
        if (isFileText) {
            const isOldName = oldStems.has(stem);
            if (isOldName)
                return true;
        }
    }
    return false;
}

// A line that still names an old file: a script, a page, a document or a string.

interface LeftoverLines {
    liveLines: string[];
    commentLineCount: number;
}

function collectLeftoverLines(shownPath: string, lines: string[], liveLines: string[], oldStems: Set<string>, leftovers: LeftoverLines): void {
    for (let index = 0; index < lines.length; index++) {
        const hasLiveOldName = containsOldName(liveLines[index], oldStems);
        if (hasLiveOldName)
            leftovers.liveLines.push(`left for you: ${shownPath}:${index + 1}: ${lines[index].trim().slice(0, 160)}`);
        if (!hasLiveOldName) {
            const hasOldName = containsOldName(lines[index], oldStems);
            if (hasOldName)
                leftovers.commentLineCount++;
        }
    }
}

// Print a live line with an old name. Only count a comment line with an old name.
export function listLeftoverLines(filePath: string, shownPath: string, text: string, oldStems: Set<string>): LeftoverLines {
    const leftovers: LeftoverLines = { liveLines: [], commentLineCount: 0 };
    const isBinary = text.includes("\u0000");
    if (isBinary)
        return leftovers;
    const lines = text.split("\n");
    const liveLines = hideRanges(text, listCommentRanges(filePath, text)).split("\n");
    collectLeftoverLines(shownPath, lines, liveLines, oldStems, leftovers);
    return leftovers;
}
