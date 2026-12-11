// After a cut, moves the tests of the moved functions to the test file of the new file.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { countFileLines, listTestFileCandidates } from "../../debt-ratchet/debtCompute.ts";
import { findCommentStart } from "./findSplitLine.ts";
import { createSource, listDeclaredNames } from "./formatNewFileText.ts";
import { buildSplitTexts } from "./moveToNewFile.ts";
import { isSetupNeeded, listTestsToMove } from "./testBlocks.ts";

function readSource(filePath: string): ts.SourceFile {
    return createSource(filePath, readFileSync(filePath, "utf8"));
}

function getTestFileOf(repoRoot: string, filePath: string): string | undefined {
    for (const candidate of listTestFileCandidates(filePath, repoRoot)) {
        const isOnDisk = existsSync(candidate);
        if (isOnDisk)
            return candidate;
    }
    return undefined;
}

// The new test file has the same name pattern as the old one.
function getTestFileNameOf(repoRoot: string, testFile: string, filePath: string, newPath: string): string {
    const pattern = listTestFileCandidates(filePath, repoRoot).indexOf(testFile);
    return listTestFileCandidates(newPath, repoRoot)[pattern];
}

function isFunction(statement: ts.Statement): boolean {
    const isDeclared = ts.isFunctionDeclaration(statement);
    if (isDeclared)
        return true;
    const isVariable = ts.isVariableStatement(statement);
    if (!isVariable)
        return false;
    const value = statement.declarationList.declarations[0].initializer;
    if (value === undefined)
        return false;
    return ts.isArrowFunction(value) || ts.isFunctionExpression(value);
}

function getFunctionNames(filePath: string): string[] {
    const names: string[] = [];
    for (const statement of readSource(filePath).statements) {
        const isNamed = isFunction(statement);
        if (isNamed)
            names.push(...listDeclaredNames(statement));
    }
    return names;
}

// The tests to move go to the end of the file, so one "Move to file" action takes them all.
function formatTestsLast(testSource: ts.SourceFile, testsToMove: ts.Statement[]): { text: string; splitLine: number } {
    let keptText = testSource.text;
    const movedTexts: string[] = [];
    for (const statement of [...testsToMove].reverse()) {
        const start = findCommentStart(testSource, statement);
        movedTexts.unshift(testSource.text.slice(start, statement.end));
        keptText = `${keptText.slice(0, start)}${keptText.slice(statement.end).replace(/^\s*\n/, "")}`;
    }
    const head = keptText.trimEnd();
    return { text: `${head}\n\n${movedTexts.join("\n\n")}\n`, splitLine: head.split("\n").length + 2 };
}

// False: the new test file cannot work alone, and no file changes.
function moveTestBlocks(repoRoot: string, testsToMove: ts.Statement[], testFile: string, newTestFile: string): boolean {
    const testSource = testsToMove[0].getSourceFile();
    const isNameUsed = existsSync(newTestFile);
    if (isNameUsed)
        return false;
    const isBoundToOldFile = isSetupNeeded(testSource, testsToMove);
    if (isBoundToOldFile)
        return false;
    const { text, splitLine } = formatTestsLast(testSource, testsToMove);
    writeFileSync(testFile, text);
    for (const [path, newText] of buildSplitTexts(repoRoot, testFile, splitLine, newTestFile)!)
        writeFileSync(path, newText);
    return true;
}

// Gives the test files that need a helper.
function moveListedTests(repoRoot: string, testsToMove: ts.Statement[], testFile: string, newTestFile: string, maxFileLines: number): string[] {
    const isMoved = moveTestBlocks(repoRoot, testsToMove, testFile, newTestFile);
    if (!isMoved)
        return [testFile];
    const isLong = countFileLines(newTestFile) > maxFileLines;
    return isLong ? [newTestFile] : [];
}

export function moveTests(repoRoot: string, filePath: string, newPath: string, maxFileLines: number): string[] {
    const testFile = getTestFileOf(repoRoot, filePath);
    if (testFile !== undefined) {
        const testsToMove = listTestsToMove(readSource(testFile), getFunctionNames(newPath), getFunctionNames(filePath));
        if (testsToMove.length > 0) {
            const newTestFile = getTestFileNameOf(repoRoot, testFile, filePath, newPath);
            return moveListedTests(repoRoot, testsToMove, testFile, newTestFile, maxFileLines);
        }
    }
    return [];
}
