// test-helpers
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import type ts from "typescript";

export function createFolderWithFiles(files: Record<string, string>): Record<string, string> {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/rename spots-`));
    const filePaths: Record<string, string> = {};
    for (const [name, text] of Object.entries(files)) {
        filePaths[name] = `${folder}/${name}`;
        writeFileSync(filePaths[name], text);
    }
    return filePaths;
}

// One spot for the nth time that the word appears in the file text.
export function createSpotAtOccurrence(filePath: string, word: string, occurrence: number): ts.RenameLocation {
    const text = readFileSync(filePath, "utf8");
    let start = -1;
    for (let found = 0; found <= occurrence; found++)
        start = text.indexOf(word, start + 1);
    return { fileName: filePath, textSpan: { start, length: word.length } };
}
