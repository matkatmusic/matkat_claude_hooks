// Reads the test blocks of a test file: which blocks can move, and which need setup of the file.
import ts from "typescript";
import { isDeclaration } from "./findSplitLine.ts";
import { listDeclaredNames } from "./formatNewFileText.ts";

// One test is one test, it or describe block of the top level.
export function isTestBlock(statement: ts.Statement): boolean {
    const blockStart = /^(test|it|describe)\b/;
    const isCall = ts.isExpressionStatement(statement);
    const hasBlockName = blockStart.test(statement.getText());
    return isCall && hasBlockName;
}

// A whole word: the name get does not match getAll.
function containsName(testBlock: ts.Statement, names: string[]): boolean {
    for (const name of names) {
        const word = new RegExp(`(?<![\\w$])${name.replace(/\$/g, "\\$")}(?![\\w$])`);
        const isUsed = word.test(testBlock.getText());
        if (isUsed)
            return true;
    }
    return false;
}

export function listTestsToMove(testSource: ts.SourceFile, movedNames: string[], keptNames: string[]): ts.Statement[] {
    const testsToMove: ts.Statement[] = [];
    for (const statement of testSource.statements) {
        const isTest = isTestBlock(statement);
        if (!isTest)
            continue;
        const usesMovedName = containsName(statement, movedNames);
        const usesKeptName = containsName(statement, keptNames);
        if (usesMovedName) {
            if (!usesKeptName)
                testsToMove.push(statement);
        }
    }
    return testsToMove;
}

// Setup is top-level code that the new file would not get, for example beforeEach.
function isSetup(statement: ts.Statement): boolean {
    const isImport = ts.isImportDeclaration(statement);
    if (isImport)
        return statement.importClause === undefined;
    return !isDeclaration(statement) && !isTestBlock(statement);
}

function containsFileSetup(testSource: ts.SourceFile): boolean {
    for (const statement of testSource.statements) {
        const isFound = isSetup(statement);
        if (isFound)
            return true;
    }
    return false;
}

// Each top-level name of the test file, also the names inside a { a, b } pattern.
function listLocalNames(testSource: ts.SourceFile): string[] {
    const names: string[] = [];
    for (const statement of testSource.statements) {
        const isLocal = isDeclaration(statement);
        if (isLocal)
            for (const name of listDeclaredNames(statement))
                names.push(...name.match(/[\w$]+/g)!);
    }
    return names;
}

// A moved test needs the setup of the old file, or a helper or value of it.
export function isSetupNeeded(testSource: ts.SourceFile, testsToMove: ts.Statement[]): boolean {
    const hasFileSetup = containsFileSetup(testSource);
    if (hasFileSetup)
        return true;
    const localNames = listLocalNames(testSource);
    for (const testBlock of testsToMove) {
        const isUsed = containsName(testBlock, localNames);
        if (isUsed)
            return true;
    }
    return false;
}
