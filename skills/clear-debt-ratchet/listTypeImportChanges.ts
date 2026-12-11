// The mod loader keeps each value import, so an import of a type must say "type".
import { parse } from "node:path";
import ts from "typescript";

// An interface or a type alias. A class and an enum are values.
function isTypeName(checker: ts.TypeChecker, name: ts.Node): boolean {
    let symbol = checker.getSymbolAtLocation(name)!;
    const isAlias = (symbol.flags & ts.SymbolFlags.Alias) !== 0;
    if (isAlias)
        symbol = checker.getAliasedSymbol(symbol);
    const isValue = (symbol.flags & ts.SymbolFlags.Value) !== 0;
    if (isValue)
        return false;
    return (symbol.flags & ts.SymbolFlags.Type) !== 0;
}

function listImportNameNodes(declaration: ts.ImportDeclaration): ts.Node[] {
    const names: ts.Node[] = [];
    const defaultName = declaration.importClause?.name;
    if (defaultName !== undefined)
        names.push(defaultName);
    const bindings = declaration.importClause?.namedBindings as ts.NamedImports | undefined;
    for (const specifier of bindings?.elements ?? [])
        names.push(specifier.name);
    return names;
}

function listNameNodes(statement: ts.Statement): ts.Node[] {
    const isInterface = ts.isInterfaceDeclaration(statement);
    if (isInterface)
        return [statement.name];
    const isTypeAlias = ts.isTypeAliasDeclaration(statement);
    if (isTypeAlias)
        return [statement.name];
    const isImport = ts.isImportDeclaration(statement);
    return isImport ? listImportNameNodes(statement) : [];
}

// The names of a file that are types: declared in the file, or imported by it.
export function listTypeNames(checker: ts.TypeChecker, sourceFile: ts.SourceFile): Set<string> {
    const typeNames = new Set<string>();
    for (const statement of sourceFile.statements) {
        for (const name of listNameNodes(statement)) {
            const isType = isTypeName(checker, name);
            if (isType)
                typeNames.add(name.getText());
        }
    }
    return typeNames;
}

function formatSpecifier(specifier: ts.ImportSpecifier, isMarked: boolean): string {
    const bareText = specifier.getText().replace(/^type\s+/, "");
    return isMarked ? `type ${bareText}` : bareText;
}

// A default type cannot be marked inside the braces, so it gets its own line.
function formatSplitImport(declaration: ts.ImportDeclaration, specifiers: readonly ts.ImportSpecifier[], typeSpecifiers: Set<ts.ImportSpecifier>): string {
    const from = declaration.moduleSpecifier.getText();
    const isEachNamedType = typeSpecifiers.size === specifiers.length;
    const names: string[] = [];
    for (const specifier of specifiers)
        names.push(formatSpecifier(specifier, !isEachNamedType && typeSpecifiers.has(specifier)));
    const typeWord = isEachNamedType ? "type " : "";
    return `import type ${declaration.importClause!.name!.text} from ${from};\nimport ${typeWord}{ ${names.join(", ")} } from ${from};`;
}

function listWholeImportChanges(clause: ts.ImportClause, specifiers: readonly ts.ImportSpecifier[]): ts.TextChange[] {
    const changes = [{ span: { start: clause.getStart(), length: 0 }, newText: "type " }];
    for (const specifier of specifiers) {
        const nameStart = (specifier.propertyName ?? specifier.name).getStart();
        changes.push({ span: { start: specifier.getStart(), length: nameStart - specifier.getStart() }, newText: "" });
    }
    return changes;
}

function listSpecifierChanges(typeSpecifiers: Set<ts.ImportSpecifier>): ts.TextChange[] {
    const changes: ts.TextChange[] = [];
    for (const specifier of typeSpecifiers) {
        if (!specifier.isTypeOnly)
            changes.push({ span: { start: specifier.getStart(), length: 0 }, newText: "type " });
    }
    return changes;
}

// readsExportedName: the type names are the names of the file that the import reads, not of this file.
function listTypeSpecifiers(specifiers: readonly ts.ImportSpecifier[], typeNames: Set<string>, readsExportedName: boolean): Set<ts.ImportSpecifier> {
    const typeSpecifiers = new Set<ts.ImportSpecifier>();
    for (const specifier of specifiers) {
        const name = readsExportedName ? (specifier.propertyName ?? specifier.name) : specifier.name;
        const isType = typeNames.has(name.text);
        if (isType)
            typeSpecifiers.add(specifier);
    }
    return typeSpecifiers;
}

function listDeclarationChanges(declaration: ts.ImportDeclaration, typeNames: Set<string>, readsExportedName: boolean): ts.TextChange[] {
    const clause = declaration.importClause!;
    const specifiers = (clause.namedBindings as ts.NamedImports | undefined)?.elements ?? [];
    const typeSpecifiers = listTypeSpecifiers(specifiers, typeNames, readsExportedName);
    const hasDefaultType = typeNames.has(clause.name?.text ?? "");
    const hasNamedImports = specifiers.length > 0;
    const needsOwnDefaultLine = hasDefaultType && hasNamedImports;
    if (needsOwnDefaultLine)
        return [{ span: { start: declaration.getStart(), length: declaration.getWidth() }, newText: formatSplitImport(declaration, specifiers, typeSpecifiers) }];
    const hasDefaultValue = clause.name !== undefined && !hasDefaultType;
    const isEachNameType = !hasDefaultValue && typeSpecifiers.size === specifiers.length;
    return isEachNameType ? listWholeImportChanges(clause, specifiers) : listSpecifierChanges(typeSpecifiers);
}

function isMarkableImport(statement: ts.Statement): statement is ts.ImportDeclaration {
    const isImport = ts.isImportDeclaration(statement);
    if (!isImport)
        return false;
    const clause = statement.importClause;
    if (clause === undefined)
        return false;
    if (clause.isTypeOnly)
        return false;
    const bindings = clause.namedBindings;
    return bindings === undefined || ts.isNamedImports(bindings);
}

function isImportOfFile(declaration: ts.ImportDeclaration, filePath: string): boolean {
    const specifier = declaration.moduleSpecifier as ts.StringLiteral;
    return parse(specifier.text).name === parse(filePath).name;
}

// movedPath: only the imports of this file are marked. undefined: each import is marked.
export function listTypeImportChanges(sourceFile: ts.SourceFile, typeNames: Set<string>, movedPath: string | undefined): ts.TextChange[] {
    const changes: ts.TextChange[] = [];
    const readsExportedName = movedPath !== undefined;
    for (const statement of sourceFile.statements) {
        const isMarkable = isMarkableImport(statement);
        if (!isMarkable)
            continue;
        const isChecked = movedPath === undefined ? true : isImportOfFile(statement, movedPath);
        if (isChecked)
            changes.push(...listDeclarationChanges(statement, typeNames, readsExportedName));
    }
    return changes;
}
