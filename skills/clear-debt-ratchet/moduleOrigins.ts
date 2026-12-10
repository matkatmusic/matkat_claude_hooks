// Tells which package or node module a name comes from, with the TypeScript checker.
import type ts from "typescript";
import { findVariableDeclaration, getRoot, type Compiler } from "./callOrigins.ts";

function getImportedSpecifier(typescript: Compiler["typescript"], declaration: ts.Node): ts.Expression | undefined {
    const isImportSpecifier = typescript.isImportSpecifier(declaration);
    if (isImportSpecifier)
        return declaration.parent.parent.parent.moduleSpecifier;
    const isNamespaceImport = typescript.isNamespaceImport(declaration);
    if (isNamespaceImport)
        return declaration.parent.parent.moduleSpecifier;
    const isImportClause = typescript.isImportClause(declaration);
    if (isImportClause)
        return declaration.parent.moduleSpecifier;
    return undefined;
}

function getDeclaredSpecifier(compiler: Compiler, declaration: ts.Node): ts.Expression | undefined {
    const { typescript } = compiler;
    const importedSpecifier = getImportedSpecifier(typescript, declaration);
    if (importedSpecifier !== undefined)
        return importedSpecifier;
    const isExportSpecifier = typescript.isExportSpecifier(declaration);
    if (isExportSpecifier)
        return declaration.parent.parent.moduleSpecifier;
    return undefined;
}

function isLocalFileName(moduleName: string): boolean {
    const isRelative = moduleName.startsWith(".");
    const isRooted = moduleName.startsWith("/");
    const isLocalFile = isRelative || isRooted;
    return isLocalFile;
}

function isModuleLoadCall(typescript: Compiler["typescript"], call: ts.CallExpression): boolean {
    const isImportCall = call.expression.kind === typescript.SyntaxKind.ImportKeyword;
    const isRequireCall = call.expression.getText() === "require";
    return isImportCall || isRequireCall;
}

function findModuleOfLoadedSpecifier(typescript: Compiler["typescript"], call: ts.CallExpression): string | undefined {
    const specifier = call.arguments[0];
    const isLiteral = typescript.isStringLiteralLike(specifier);
    if (!isLiteral)
        return undefined;
    const isLocalFile = isLocalFileName(specifier.text);
    return isLocalFile ? undefined : specifier.text;
}

// The module of `require("x")`, `import("x")`, or of the factory call that made the value.
function findModuleOfValue(compiler: Compiler, value: ts.Expression): string | undefined {
    const { typescript } = compiler;
    const unwrapped = typescript.isAwaitExpression(value) ? value.expression : value;
    const isCall = typescript.isCallExpression(unwrapped);
    const isConstruction = typescript.isNewExpression(unwrapped);
    const isInvocation = isCall || isConstruction;
    if (!isInvocation)
        return undefined;
    const call = unwrapped as ts.CallExpression;
    const isModuleLoad = isModuleLoadCall(typescript, call);
    if (isModuleLoad)
        return findModuleOfLoadedSpecifier(typescript, call);
    return findModule(compiler, getRoot(compiler, call.expression));
}

function findModuleOfDeclaredSpecifier(compiler: Compiler, declaration: ts.Node): string | undefined {
    const specifier = getDeclaredSpecifier(compiler, declaration);
    if (specifier === undefined)
        return undefined;
    const moduleName = (specifier as ts.StringLiteral).text;
    const isLocalFile = isLocalFileName(moduleName);
    return isLocalFile ? undefined : moduleName;
}

function findModuleOfSymbol(compiler: Compiler, symbol: ts.Symbol): string | undefined {
    const declaration = symbol.declarations?.[0];
    if (declaration === undefined)
        return undefined;
    const declaredModule = findModuleOfDeclaredSpecifier(compiler, declaration);
    if (declaredModule !== undefined)
        return declaredModule;
    const isAlias = (symbol.flags & compiler.typescript.SymbolFlags.Alias) !== 0;
    if (isAlias) {
        const next = compiler.checker.getImmediateAliasedSymbol(symbol);
        return next === undefined ? undefined : findModuleOfSymbol(compiler, next);
    }
    const initializer = findVariableDeclaration(compiler, declaration)?.initializer;
    return initializer === undefined ? undefined : findModuleOfValue(compiler, initializer);
}

// The package or node module that a root name comes from; undefined for a local or global name.
export function findModule(compiler: Compiler, root: ts.Expression): string | undefined {
    const symbol = compiler.checker.getSymbolAtLocation(root);
    return symbol === undefined ? undefined : findModuleOfSymbol(compiler, symbol);
}
