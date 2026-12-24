// Lists lines that still hold an old name after a rename.
// import { readFileSync } from "node:fs";
import { readTextIfPresent } from "./listedFiles.ts";
import { relative } from "node:path";
import { listRepoFiles } from "./repoFiles.ts";

function addOldNameLines(oldNameLines: string[], shownPath: string, text: string, wholeWord: RegExp): void {
    const lines = text.split("\n");
    for (let index = 0; index < lines.length; index++) {
        const hasOldName = wholeWord.test(lines[index]);
        if (hasOldName)
            oldNameLines.push(`leftover: ${shownPath}:${index + 1}: ${lines[index].trim()}`);
    }
}

// export function listOldNameLines(repoRoot: string, oldName: string): string[] {
// export function listOldNameLines(repoRoot: string, oldName: string, textFilePattern: RegExp = /\.(ts|js|mjs|sh|json|md)$/): string[] {
export function listOldNameLines(repoRoot: string, oldName: string, textFilePattern: RegExp = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/): string[] {
    const wholeWord = new RegExp(`(?<![\\w$])${oldName.replaceAll("$", "\\$")}(?![\\w$])`);
    const oldNameLines: string[] = [];
    for (const filePath of listRepoFiles(repoRoot)) {
        // const isTextFile = /\.(ts|js|mjs|sh|json|md)$/.test(filePath);
        const isTextFile = textFilePattern.test(filePath);
        // if (isTextFile)
        //     addOldNameLines(oldNameLines, relative(repoRoot, filePath), readFileSync(filePath, "utf8"), wholeWord);
        const text = isTextFile ? readTextIfPresent(filePath) : undefined;
        if (text !== undefined)
            addOldNameLines(oldNameLines, relative(repoRoot, filePath), text, wholeWord);
    }
    return oldNameLines;
}
