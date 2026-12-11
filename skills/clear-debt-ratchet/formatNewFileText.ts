// The new file of a cut: the imports of the TypeScript action, then the moved text as it was.
import ts from "typescript";
import { findMovedEnd } from "./findSplitLine.ts";
import { formatNewImports } from "./formatNewImports.ts";

export function createSource(filePath: string, text: string): ts.SourceFile {
    return ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
}

export function listDeclaredNames(statement: ts.Statement): string[] {
    const names: string[] = [];
    const isVariable = ts.isVariableStatement(statement);
    if (isVariable) {
        for (const declaration of statement.declarationList.declarations)
            names.push(declaration.name.getText());
        return names;
    }
    const { name } = statement as ts.DeclarationStatement;
    if (name !== undefined)
        names.push(name.getText());
    return names;
}

function isExported(statement: ts.Statement): boolean {
    return (ts.getCombinedModifierFlags(statement as unknown as ts.Declaration) & ts.ModifierFlags.Export) !== 0;
}

// // The import lines came from the action as text.
// function readNewFileFacts(newFile: ts.SourceFile): { imports: string; exportedNames: Set<string> } {
//     const importTexts: string[] = [];
//     const exportedNames = new Set<string>();
//     for (const statement of newFile.statements) {
//         const isImport = ts.isImportDeclaration(statement);
//         if (isImport)
//             importTexts.push(statement.getText());
//         const hasExport = isExported(statement);
//         if (hasExport)
//             for (const name of listDeclaredNames(statement))
//                 exportedNames.add(name);
//     }
//     return { imports: importTexts.join("\n"), exportedNames };
// }

// The action gives the imports of the new file, and which moved names need an export.
function readNewFileFacts(newFile: ts.SourceFile): { imports: ts.ImportDeclaration[]; exportedNames: Set<string> } {
    const imports: ts.ImportDeclaration[] = [];
    const exportedNames = new Set<string>();
    for (const statement of newFile.statements) {
        const isImport = ts.isImportDeclaration(statement);
        if (isImport)
            imports.push(statement);
        const hasExport = isExported(statement);
        if (hasExport)
            for (const name of listDeclaredNames(statement))
                exportedNames.add(name);
    }
    return { imports, exportedNames };
}

function isMissingExport(statement: ts.Statement, exportedNames: Set<string>): boolean {
    const hasExport = isExported(statement);
    if (hasExport)
        return false;
    for (const name of listDeclaredNames(statement)) {
        const isImported = exportedNames.has(name);
        if (isImported)
            return true;
    }
    return false;
}

// The text from the cut to the start block or file end, unchanged, plus the needed export words.
function formatMovedText(sourceFile: ts.SourceFile, cutPosition: number, exportedNames: Set<string>): string {
    let text = sourceFile.text.slice(0, findMovedEnd(sourceFile));
    for (const statement of [...sourceFile.statements].reverse()) {
        const start = statement.getStart(sourceFile);
        const isKept = start < cutPosition;
        if (isKept)
            continue;
        const addsExport = isMissingExport(statement, exportedNames);
        if (addsExport)
            text = `${text.slice(0, start)}export ${text.slice(start)}`;
    }
    const tail = text.slice(cutPosition);
    const movedText = tail.replace(/^\s*\n/, "");
    return `${movedText.trimEnd()}\n`;
}

// The dropped comments go back above the start block, so the block stays last.
function formatWithDroppedText(oldText: string, droppedText: string): string {
    const end = findMovedEnd(createSource("old.ts", oldText));
    const head = `${oldText.slice(0, end).trimEnd()}${droppedText}\n`;
    const startBlockText = oldText.slice(end);
    return startBlockText === "" ? head : `${head}\n${startBlockText}\n`;
}

// The action also drops the comments between the last kept statement and the cut, so they come back here.
export function formatOldFileText(sourceFile: ts.SourceFile, cutPosition: number, actionText: string): string {
    let keptEnd = 0;
    for (const statement of sourceFile.statements) {
        const isKept = statement.end <= cutPosition;
        if (isKept)
            keptEnd = statement.end;
    }
    const lineEnd = sourceFile.text.indexOf("\n", keptEnd);
    const droppedText = sourceFile.text.slice(lineEnd, cutPosition).trimEnd();
    const oldText = actionText.trimEnd();
    const isMissing = !oldText.includes(droppedText.trim());
    return isMissing ? formatWithDroppedText(oldText, droppedText) : `${oldText}\n`;
}

export function formatNewFileText(sourceFile: ts.SourceFile, cutPosition: number, actionFile: ts.SourceFile): string {
    const { imports, exportedNames } = readNewFileFacts(actionFile);
    const movedText = formatMovedText(sourceFile, cutPosition, exportedNames);
    // return imports === "" ? movedText : `${imports}\n\n${movedText}`;
    const importText = formatNewImports(sourceFile, imports).join("\n");
    return importText === "" ? movedText : `${importText}\n\n${movedText}`;
}
