// The TypeScript action can write an import in another shape. The line of the old file wins.
import ts from "typescript";

function addNamedShapes(shapes: Map<string, string>, bindings: ts.NamedImportBindings, from: string): void {
    const isNamespace = ts.isNamespaceImport(bindings);
    if (isNamespace) {
        shapes.set(bindings.name.text, `* ${from}`);
        return;
    }
    for (const element of bindings.elements)
        shapes.set(element.name.text, `${(element.propertyName ?? element.name).text} ${from}`);
}

// Gives each local name of an import line, with the shape that brings it in.
function listImportShapes(declaration: ts.ImportDeclaration): Map<string, string> {
    const shapes = new Map<string, string>();
    const clause = declaration.importClause;
    const from = (declaration.moduleSpecifier as ts.StringLiteral).text;
    if (clause?.name !== undefined)
        shapes.set(clause.name.text, `default ${from}`);
    if (clause?.namedBindings !== undefined)
        addNamedShapes(shapes, clause.namedBindings, from);
    return shapes;
}

// The text of "* as ns" or "{ a, b }". undefined: no wanted name.
function formatBindings(bindings: ts.NamedImportBindings, wanted: Set<string>): string | undefined {
    const isNamespace = ts.isNamespaceImport(bindings);
    if (isNamespace)
        return wanted.has(bindings.name.text) ? `* as ${bindings.name.text}` : undefined;
    const names: string[] = [];
    for (const element of bindings.elements) {
        const isWanted = wanted.has(element.name.text);
        if (isWanted)
            names.push(element.getText());
    }
    return names.length > 0 ? `{ ${names.join(", ")} }` : undefined;
}

function listImportParts(clause: ts.ImportClause, wanted: Set<string>): string[] {
    const parts: string[] = [];
    const isDefaultWanted = wanted.has(clause.name?.text ?? "");
    if (isDefaultWanted)
        parts.push(clause.name!.text);
    if (clause.namedBindings === undefined)
        return parts;
    const bindingsText = formatBindings(clause.namedBindings, wanted);
    if (bindingsText !== undefined)
        parts.push(bindingsText);
    return parts;
}

// The old line, with only the wanted names. undefined: the line brings none of them.
function formatImportOf(declaration: ts.ImportDeclaration, wanted: Set<string>): string | undefined {
    const clause = declaration.importClause;
    if (clause === undefined)
        return undefined;
    const parts = listImportParts(clause, wanted);
    if (parts.length === 0)
        return undefined;
    const typeWord = clause.isTypeOnly ? "type " : "";
    const tail = declaration.getText().slice(declaration.moduleSpecifier.getStart() - declaration.getStart());
    return `import ${typeWord}${parts.join(", ")} from ${tail}`;
}

function containsOtherShape(shapes: Map<string, string>, oldShapes: Map<string, string>): boolean {
    for (const [name, shape] of shapes) {
        const oldShape = oldShapes.get(name) ?? shape;
        if (oldShape !== shape)
            return true;
    }
    return false;
}

function readOldShapes(oldImports: ts.ImportDeclaration[]): Map<string, string> {
    const oldShapes = new Map<string, string>();
    for (const declaration of oldImports) {
        for (const [name, shape] of listImportShapes(declaration))
            oldShapes.set(name, shape);
    }
    return oldShapes;
}

// Keeps the action lines with old shapes, and gives the names of the other lines.
function addKeptLines(lines: string[], actionImports: ts.ImportDeclaration[], oldShapes: Map<string, string>): Set<string> {
    const rewrittenNames = new Set<string>();
    for (const declaration of actionImports) {
        const shapes = listImportShapes(declaration);
        const isRewritten = containsOtherShape(shapes, oldShapes);
        if (!isRewritten) {
            lines.push(declaration.getText());
            continue;
        }
        for (const name of shapes.keys())
            rewrittenNames.add(name);
    }
    return rewrittenNames;
}

export function listImportDeclarations(sourceFile: ts.SourceFile): ts.ImportDeclaration[] {
    const declarations: ts.ImportDeclaration[] = [];
    for (const statement of sourceFile.statements) {
        const isImport = ts.isImportDeclaration(statement);
        if (isImport)
            declarations.push(statement);
    }
    return declarations;
}

export function formatNewImports(oldFile: ts.SourceFile, actionImports: ts.ImportDeclaration[]): string[] {
    const oldImports = listImportDeclarations(oldFile);
    const lines: string[] = [];
    const rewrittenNames = addKeptLines(lines, actionImports, readOldShapes(oldImports));
    for (const declaration of oldImports) {
        const line = formatImportOf(declaration, rewrittenNames);
        if (line !== undefined)
            lines.push(line);
    }
    return lines;
}
