// The exported top-level values that a source file declares. Functions are not values here.
import ts from "typescript";

export interface ExportedValue {
    name: string;
    firstLine: number;
    lastLine: number;
}

function isExportedStatement(statement: ts.VariableStatement): boolean {
    for (const modifier of statement.modifiers ?? []) {
        const isExport = modifier.kind === ts.SyntaxKind.ExportKeyword;
        if (isExport)
            return true;
    }
    return false;
}

function isFunctionValue(value: ts.Expression | undefined): boolean {
    if (value === undefined)
        return false;
    const isArrow = ts.isArrowFunction(value);
    const isExpression = ts.isFunctionExpression(value);
    return isArrow || isExpression;
}

function getLineNumber(sourceFile: ts.SourceFile, position: number): number {
    return sourceFile.getLineAndCharacterOfPosition(position).line + 1;
}

function listStatementValues(sourceFile: ts.SourceFile, statement: ts.VariableStatement): ExportedValue[] {
    // getStart without the source file throws when the nodes have no parent pointers.
    const firstLine = getLineNumber(sourceFile, statement.getStart(sourceFile));
    const lastLine = getLineNumber(sourceFile, statement.getEnd());
    const values: ExportedValue[] = [];
    for (const declaration of statement.declarationList.declarations) {
        const hasPlainName = ts.isIdentifier(declaration.name);
        if (!hasPlainName)
            continue;
        const isFunction = isFunctionValue(declaration.initializer);
        if (!isFunction)
            values.push({ name: declaration.name.text, firstLine, lastLine });
    }
    return values;
}

export function listExportedValues(sourceFile: ts.SourceFile): ExportedValue[] {
    const values: ExportedValue[] = [];
    for (const statement of sourceFile.statements) {
        const isVariable = ts.isVariableStatement(statement);
        if (!isVariable)
            continue;
        const isExported = isExportedStatement(statement);
        if (isExported)
            values.push(...listStatementValues(sourceFile, statement));
    }
    return values;
}
