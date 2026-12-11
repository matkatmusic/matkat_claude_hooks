// Moves the code below a cut line to a new file. TypeScript "Move to file" repairs imports.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { findMovedEnd } from "./findSplitLine.ts";
import { createSource,formatNewFileText, formatOldFileText } from "./formatNewFileText.ts";
import { listTypeImportChanges, listTypeNames } from "./listTypeImportChanges.ts";
import { createRepoLanguageService } from "./renameExportedFunction.ts";
import { loadSourceProgram } from "./sourceFacts.ts";

// At one start, the removal goes first: else it removes the text that was just put there.
function compareLaterChangeFirst(first: ts.TextChange, second: ts.TextChange): number {
    // return second.span.start - first.span.start;
    return second.span.start - first.span.start || second.span.length - first.span.length;
}

function formatChangedText(text: string, changes: readonly ts.TextChange[]): string {
    let newText = text;
    // Back to front, so the places before a change stay right.
    // for (const change of [...changes].sort(compareLaterChangeFirst))
    // reversed first, so two inserts at one start keep their order
    for (const change of [...changes].reverse().sort(compareLaterChangeFirst))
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

interface MoveEdits {
    edits: readonly ts.FileTextChanges[];
    typeNames: Set<string>;
}

// function listMoveEdits(repoRoot: string, sourceFile: ts.SourceFile, cutPosition: number, newPath: string): readonly ts.FileTextChanges[] {
function listMoveEdits(repoRoot: string, sourceFile: ts.SourceFile, cutPosition: number, newPath: string): MoveEdits {
    const { typescript, program } = loadSourceProgram([]);
    const service = createRepoLanguageService(typescript, program.getCompilerOptions(), repoRoot);
    const range = findMovedRange(sourceFile, cutPosition);
    const hasTsEndings = containsTsEndings(sourceFile.text);
    const preferences: ts.UserPreferences = hasTsEndings ? { importModuleSpecifierEnding: "js" } : {};
    const found = service.getEditsForRefactor(sourceFile.fileName, ts.getDefaultFormatCodeSettings(), range, "Move to file", "Move to file", preferences, { targetFile: newPath });
    const movedProgram = service.getProgram()!;
    const typeNames = listTypeNames(movedProgram.getTypeChecker(), movedProgram.getSourceFile(sourceFile.fileName)!);
    // return found?.edits ?? [];
    return { edits: found?.edits ?? [], typeNames };
}

// Split files: mark all imports. Others: only new file imports.
function addTypeWords(texts: Map<string, string>, typeNames: Set<string>, filePath: string, newPath: string): void {
    for (const [path, text] of texts) {
        const isSplitFile = path === filePath || path === newPath;
        const changes = listTypeImportChanges(createSource(path, text), typeNames, isSplitFile ? undefined : newPath);
        texts.set(path, formatChangedText(text, changes));
    }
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
    // const texts = readEditedTexts(listMoveEdits(repoRoot, sourceFile, cutPosition, newPath), newPath);
    const { edits, typeNames } = listMoveEdits(repoRoot, sourceFile, cutPosition, newPath);
    const texts = readEditedTexts(edits, newPath);
    const newText = texts.get(newPath);
    if (newText === undefined)
        return undefined;
    texts.set(newPath, formatNewFileText(sourceFile, cutPosition, createSource(newPath, newText)));
    texts.set(filePath, formatOldFileText(sourceFile, cutPosition, texts.get(filePath)!));
    addTypeWords(texts, typeNames, filePath, newPath);
    return texts;
}
