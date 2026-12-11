// Finds the line where the split program cuts a long file.
import ts from "typescript";

// The start block of a script is the last statement of the file. It never moves.
function findStartBlock(sourceFile: ts.SourceFile): ts.Statement | undefined {
    const last = sourceFile.statements.at(-1);
    if (last === undefined)
        return undefined;
    const isIf = ts.isIfStatement(last);
    if (!isIf)
        return undefined;
    return last.expression.getText(sourceFile) === "import.meta.main" ? last : undefined;
}

// The start of the comments above a statement, or of the statement itself.
export function findCommentStart(sourceFile: ts.SourceFile, statement: ts.Statement): number {
    const comments = ts.getLeadingCommentRanges(sourceFile.text, statement.pos);
    return comments?.[0].pos ?? statement.getStart(sourceFile);
}

// The moved code ends above the start block and its comments, or at the end of the file.
export function findMovedEnd(sourceFile: ts.SourceFile): number {
    const startBlock = findStartBlock(sourceFile);
    return startBlock === undefined ? sourceFile.text.length : findCommentStart(sourceFile, startBlock);
}

function listCutStatements(sourceFile: ts.SourceFile): readonly ts.Statement[] {
    const startBlock = findStartBlock(sourceFile);
    return startBlock === undefined ? sourceFile.statements : sourceFile.statements.slice(0, -1);
}

// Other start code must not move: the old program would then do nothing.
export function isDeclaration(statement: ts.Statement): boolean {
    const isNamedCode = ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement) || ts.isVariableStatement(statement);
    return isNamedCode || ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) || ts.isEnumDeclaration(statement);
}

// A statement below the cut moves: it must start below the cut and only declare something.
function isMovable(statement: ts.Statement, sourceFile: ts.SourceFile, position: number): boolean {
    const startsBelow = statement.getStart(sourceFile) >= position;
    if (!startsBelow)
        return false;
    return isDeclaration(statement);
}

// The cut is between statements, keeps code above (not only imports) and moves only declarations.
function isSafeCut(sourceFile: ts.SourceFile, position: number): boolean {
    let keepsCode = false;
    for (const statement of listCutStatements(sourceFile)) {
        const isAbove = statement.end <= position;
        if (isAbove) {
            keepsCode = keepsCode || !ts.isImportDeclaration(statement);
            continue;
        }
        const canMove = isMovable(statement, sourceFile, position);
        if (!canMove)
            return false;
    }
    return keepsCode;
}

function isCutLine(sourceFile: ts.SourceFile, lineNumber: number, line: string): boolean {
    const isBlank = line.trim() === "";
    if (!isBlank)
        return false;
    return isSafeCut(sourceFile, sourceFile.getPositionOfLineAndCharacter(lineNumber - 1, 0));
}

// A function signature starts at column 0.
function isSignatureLine(line: string): boolean {
    return /^(export\s+)?(default\s+)?(async\s+)?function\b|^(export\s+)?const\s+\w+.*=\s*(async\s*)?\(/.test(line);
}

// One step of the upward scan: the closing brace of a function, its signature, the blank line above.
function isScanAtCutLine(found: { end: boolean; start: boolean }, sourceFile: ts.SourceFile, lineNumber: number, line: string): boolean {
    if (!found.end) {
        found.end = line.startsWith("}");
        return false;
    }
    if (!found.start) {
        found.start = isSignatureLine(line);
        return false;
    }
    return isCutLine(sourceFile, lineNumber, line);
}

export function findSplitLine(sourceFile: ts.SourceFile, maxFileLines: number): number | undefined {
    const lines = sourceFile.text.split("\n");
    const found = { end: false, start: false };
    for (let i = Math.min(maxFileLines, lines.length); i > 0; --i) {
        const isCut = isScanAtCutLine(found, sourceFile, i, lines[i - 1]);
        if (isCut)
            return i;
    }
    return undefined;
}
