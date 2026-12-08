// Changes the import text of a script file that names a renamed file.
import { existsSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import ts from "typescript";

export function listImportTargets(importerPath: string, specifier: string): string[] {
    const target = resolve(dirname(importerPath), specifier);
    const targets = [target, `${target}.ts`, `${target}.d.ts`];
    // "./name.js" means name.ts when there is no name.js.
    const targetExists = existsSync(target);
    if (!targetExists)
        targets.push(target.replace(/\.js$/, ".ts"));
    return targets;
}

function findRenamedImport(importerPath: string, specifier: string, renames: Map<string, string>): string | undefined {
    const isRelative = specifier.startsWith(".");
    if (!isRelative)
        return undefined;
    for (const candidate of listImportTargets(importerPath, specifier)) {
        const isRenamed = renames.has(candidate);
        if (isRenamed)
            return candidate;
    }
    return undefined;
}

// Keeps the folders and the ending that the import text had.
function formatSpecifier(specifier: string, oldPath: string, newPath: string): string {
    const nameStart = specifier.lastIndexOf("/") + 1;
    const folders = specifier.slice(0, nameStart);
    const writtenName = specifier.slice(nameStart);
    const oldName = basename(oldPath);
    const newName = basename(newPath);
    if (writtenName === oldName)
        return `${folders}${newName}`;
    if (`${writtenName}.ts` === oldName)
        return `${folders}${newName.slice(0, -".ts".length)}`;
    if (`${writtenName}.d.ts` === oldName)
        return `${folders}${newName.slice(0, -".d.ts".length)}`;
    return `${folders}${newName.replace(/\.ts$/, ".js")}`;
}

function compareLaterPlaceFirst(first: ts.FileReference, second: ts.FileReference): number {
    return second.pos - first.pos;
}

function replaceSpecifier(text: string, position: number, oldSpecifier: string, newSpecifier: string): string {
    // The position is the place of the opening quote.
    const start = position + 1;
    const end = start + oldSpecifier.length;
    const writtenText = text.slice(start, end);
    if (writtenText !== oldSpecifier)
        throw new Error(`Cannot find the import text ${oldSpecifier} at place ${position}.`);
    return `${text.slice(0, start)}${newSpecifier}${text.slice(end)}`;
}

function formatOneImport(filePath: string, text: string, reference: ts.FileReference, renames: Map<string, string>): string {
    const oldPath = findRenamedImport(filePath, reference.fileName, renames);
    if (oldPath === undefined)
        return text;
    const newSpecifier = formatSpecifier(reference.fileName, oldPath, renames.get(oldPath)!);
    return replaceSpecifier(text, reference.pos, reference.fileName, newSpecifier);
}

export function formatImportText(filePath: string, text: string, renames: Map<string, string>): string {
    const imports = ts.preProcessFile(text, true, true).importedFiles;
    // Back to front, so the places before a change stay right.
    imports.sort(compareLaterPlaceFirst);
    let newText = text;
    let lastPosition = -1;
    for (const reference of imports) {
        const isRepeat = reference.pos === lastPosition;
        lastPosition = reference.pos;
        if (!isRepeat)
            newText = formatOneImport(filePath, newText, reference, renames);
    }
    return newText;
}
