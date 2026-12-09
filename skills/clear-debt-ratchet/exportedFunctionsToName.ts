// The exported functions of one file: which ones need a new name, and which ones keep their name.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { getEslintLineEnd, type EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

export type RenameEntry = NonNullable<DebtLog["exportedFunctionsToRename"]>[number];

export function listExportedFunctionsToName(sourcePath: string, projectTop: string, renameEntries: RenameEntry[]): string[] {
    const names: string[] = [];
    for (const entry of renameEntries) {
        const isThisFile = resolve(projectTop, entry.path) === sourcePath;
        if (isThisFile)
            names.push(entry.functionName);
    }
    return names;
}

// A verb message does not hold the name: its line and column point at the name.
function listFlaggedNames(sourcePath: string, eslintMessages: EslintMessage[]): string[] {
    const source = readFileSync(sourcePath, "utf8").replace(/^\u{feff}/u, "");
    const lines = source.split(getEslintLineEnd());
    const flaggedNames: string[] = [];
    for (const entry of eslintMessages) {
        const isVerbMessage = entry.message.startsWith("Function names need a verb");
        if (!isVerbMessage)
            continue;
        const nameAndRest = lines[entry.line - 1].slice(entry.column - 1);
        flaggedNames.push(nameAndRest.match(/^[$\p{ID_Continue}]+/u)![0]);
    }
    return flaggedNames;
}

// `export { x as y }` and `export default x` give importers another name than the declared one.
function listLocalNames(sourcePath: string): Map<string, string> {
    const localNames = new Map<string, string>();
    for (const statement of ts.createSourceFile(sourcePath, readFileSync(sourcePath, "utf8"), ts.ScriptTarget.Latest).statements) {
        const isDefault = ts.isExportAssignment(statement);
        if (isDefault)
            addDefaultName(localNames, statement);
        const isExportList = ts.isExportDeclaration(statement);
        if (isExportList)
            addAliasNames(localNames, statement);
    }
    return localNames;
}

function addDefaultName(localNames: Map<string, string>, statement: ts.ExportAssignment): void {
    const isName = ts.isIdentifier(statement.expression);
    if (isName)
        localNames.set("default", (statement.expression as ts.Identifier).text);
}

function addAliasNames(localNames: Map<string, string>, statement: ts.ExportDeclaration): void {
    const clause = statement.exportClause;
    if (clause === undefined)
        return;
    const isList = ts.isNamedExports(clause);
    if (!isList)
        return;
    for (const element of clause.elements)
        localNames.set(element.name.text, (element.propertyName ?? element.name).text);
}

// A method is listed as Class.method, and the debt flags the method name.
function listFlaggedNamesOfExport(exportName: string, localNames: Map<string, string>, flaggedNames: string[]): string[] {
    const shortName = exportName.slice(exportName.lastIndexOf(".") + 1);
    const names: string[] = [];
    for (const name of [shortName, localNames.get(exportName) ?? shortName]) {
        const isFlagged = flaggedNames.includes(name);
        if (isFlagged)
            names.push(name);
    }
    return names;
}

// An export keeps its name only when the debt flags none of its names.
export function splitExportedNames(sourcePath: string, exportedNames: string[], eslintMessages: EslintMessage[], loggedNames: string[]): { keptNames: string[]; namesToPick: string[] } {
    const flaggedNames = listFlaggedNames(sourcePath, eslintMessages);
    const localNames = listLocalNames(sourcePath);
    const keptNames: string[] = [];
    const namesToPick = new Set(loggedNames);
    for (const exportName of exportedNames) {
        const ownFlaggedNames = listFlaggedNamesOfExport(exportName, localNames, flaggedNames);
        for (const name of ownFlaggedNames)
            namesToPick.add(name);
        const isKept = ownFlaggedNames.length === 0 && !loggedNames.includes(exportName);
        if (isKept)
            keptNames.push(exportName);
    }
    return { keptNames, namesToPick: [...namesToPick] };
}
