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

// True for a Python module name in a string, after "-m ", or as "name.py".
function containsOldPythonName(line: string, oldPythonStems: Set<string>): boolean {
    // const pythonNamePattern = /(?:["'/.]|-m )(\w+)(?!\w)|(\w+)\.py(?!\w)/g;
    // "import name" inside a quote is code that runs later. A live import line is reported by the import step.
    // const pythonNamePattern = /(?:["'][^"']*\b(?:import|from) |["'/.]|-m )(\w+)(?!\w)|(\w+)\.py(?!\w)/g;
    // The look-behind keeps a long word from costing a scan at each letter.
    // Off: the module name part. The rename now replaces a module name in each code file.
    // const pythonNamePattern = /(?:["'][^"']*\b(?:import|from) |["'/.]|-m )(\w+)(?!\w)|(?<!\w)(\w+)\.py(?!\w)/g;
    const pythonNamePattern = /(?<!\w)(\w+)\.py(?!\w)/g;
    for (const [, fileStem] of line.matchAll(pythonNamePattern)) {
        // const isOldModuleName = oldPythonStems.has(moduleName);
        // if (isOldModuleName)
        //     return true;
        const isOldFileStem = oldPythonStems.has(fileStem);
        if (isOldFileStem)
            return true;
    }
    return false;
}

// A line that still names an old file: a script, a page, a document or a string.

interface LeftoverLines {
    liveLines: string[];
    commentLineCount: number;
}

// function collectLeftoverLines(shownPath: string, lines: string[], liveLines: string[], oldStems: Set<string>, leftovers: LeftoverLines): void {
function collectLeftoverLines(shownPath: string, lines: string[], liveLines: string[], oldStems: Set<string>, leftovers: LeftoverLines, oldPythonStems: Set<string>): void {
    for (let index = 0; index < lines.length; index++) {
        // const hasLiveOldName = containsOldName(liveLines[index], oldStems);
        const hasLiveOldName = containsOldName(liveLines[index], oldStems) || containsOldPythonName(liveLines[index], oldPythonStems);
        if (hasLiveOldName)
            leftovers.liveLines.push(`leftover: ${shownPath}:${index + 1}: ${lines[index].trim().slice(0, 160)}`);
        if (!hasLiveOldName) {
            // const hasOldName = containsOldName(lines[index], oldStems);
            const hasOldName = containsOldName(lines[index], oldStems) || containsOldPythonName(lines[index], oldPythonStems);
            if (hasOldName) {
                leftovers.commentLineCount++;
                leftovers.liveLines.push(`leftover: ${shownPath}:${index + 1}: ${lines[index].trim().slice(0, 160)}`);
            }
        }
    }
}

// Print a live line and a comment line with an old name. Also count the comment lines.
// Print a live line with an old name. Only count a comment line with an old name.
// export function listLeftoverLines(filePath: string, shownPath: string, text: string, oldStems: Set<string>): LeftoverLines {
export function listLeftoverLines(filePath: string, shownPath: string, text: string, oldStems: Set<string>, oldPythonStems: Set<string> = new Set()): LeftoverLines {
    const leftovers: LeftoverLines = { liveLines: [], commentLineCount: 0 };
    const isBinary = text.includes("\u0000");
    if (isBinary)
        return leftovers;
    const lines = text.split("\n");
    const liveLines = hideRanges(text, listCommentRanges(filePath, text)).split("\n");
    // collectLeftoverLines(shownPath, lines, liveLines, oldStems, leftovers);
    collectLeftoverLines(shownPath, lines, liveLines, oldStems, leftovers, oldPythonStems);
    return leftovers;
}
