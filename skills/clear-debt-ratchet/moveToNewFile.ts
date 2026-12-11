// Moves the code below a cut line to a new file. The TypeScript "Move to file" action repairs the imports.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { findMovedEnd } from "./findSplitLine.ts";
import { createSource,formatNewFileText, formatOldFileText } from "./formatNewFileText.ts";
import { createRepoLanguageService } from "./renameExportedFunction.ts";
import { loadSourceProgram } from "./sourceFacts.ts";

function compareLaterChangeFirst(first: ts.TextChange, second: ts.TextChange): number {
    return second.span.start - first.span.start;
}

function formatChangedText(text: string, changes: readonly ts.TextChange[]): string {
    let newText = text;
    // Back to front, so the places before a change stay right.
    for (const change of [...changes].sort(compareLaterChangeFirst))
        newText = `${newText.slice(0, change.span.start)}${change.newText}${newText.slice(change.span.start + change.span.length)}`;
    return newText;
}

// New imports end in ".ts", unless each relative import of the file has no such ending.
function containsTsEndings(text: string): boolean {
    let relativeCount = 0;
    for (const { fileName } of ts.preProcessFile(text, true, true).importedFiles) {
        const isRelative = fileName.startsWith(".");
        if (!isRelative)
            continue;
        relativeCount++;
        const hasEnding = fileName.endsWith(".ts");
        if (hasEnding)
            return true;
    }
    return relativeCount === 0;
}

// The first statement below the cut, to the start block or the end of the file.
function findMovedRange(sourceFile: ts.SourceFile, cutPosition: number): ts.TextRange {
    let pos = sourceFile.text.length;
    for (const statement of sourceFile.statements) {
        const start = statement.getStart(sourceFile);
        const isMoved = start >= cutPosition;
        if (isMoved)
            pos = Math.min(pos, start);
    }
    return { pos, end: findMovedEnd(sourceFile) };
}

function listMoveEdits(repoRoot: string, sourceFile: ts.SourceFile, cutPosition: number, newPath: string): readonly ts.FileTextChanges[] {
    const { typescript, program } = loadSourceProgram([]);
    const service = createRepoLanguageService(typescript, program.getCompilerOptions(), repoRoot);
    const range = findMovedRange(sourceFile, cutPosition);
    const hasTsEndings = containsTsEndings(sourceFile.text);
    const preferences: ts.UserPreferences = hasTsEndings ? { importModuleSpecifierEnding: "js" } : {};
    const found = service.getEditsForRefactor(sourceFile.fileName, ts.getDefaultFormatCodeSettings(), range, "Move to file", "Move to file", preferences, { targetFile: newPath });
    return found?.edits ?? [];
}

function readEditedTexts(edits: readonly ts.FileTextChanges[], newPath: string): Map<string, string> {
    const texts = new Map<string, string>();
    for (const edit of edits) {
        const oldText = edit.fileName === newPath ? "" : readFileSync(edit.fileName, "utf8");
        texts.set(edit.fileName, formatChangedText(oldText, edit.textChanges));
    }
    return texts;
}

// undefined: the action gives no edits.
export function buildSplitTexts(repoRoot: string, filePath: string, splitLine: number, newPath: string): Map<string, string> | undefined {
    const sourceFile = createSource(filePath, readFileSync(filePath, "utf8"));
    const cutPosition = sourceFile.getPositionOfLineAndCharacter(splitLine - 1, 0);
    const texts = readEditedTexts(listMoveEdits(repoRoot, sourceFile, cutPosition, newPath), newPath);
    const newText = texts.get(newPath);
    if (newText === undefined)
        return undefined;
    texts.set(newPath, formatNewFileText(sourceFile, cutPosition, createSource(newPath, newText)));
    texts.set(filePath, formatOldFileText(sourceFile, cutPosition, texts.get(filePath)!));
    return texts;
}
