// The exported functions and methods that a source file declares.
import type ts from "typescript";
import { getSymbol, type Compiler } from "./callOrigins.ts";

export interface ExportedFunction {
    functionName: string;
    // A function, or the class of a method.
    nodes: ts.Node[];
}

function isHiddenMember(compiler: Compiler, member: ts.ClassElement): boolean {
    const { typescript } = compiler;
    const flags = typescript.getCombinedModifierFlags(member as ts.Declaration);
    const isRestricted = (flags & (typescript.ModifierFlags.Private | typescript.ModifierFlags.Protected)) !== 0;
    if (member.name === undefined)
        return isRestricted;
    const isHashName = typescript.isPrivateIdentifier(member.name);
    const isHidden = isRestricted || isHashName;
    return isHidden;
}

function listClassMethods(compiler: Compiler, name: string, declaration: ts.ClassLikeDeclaration): ExportedFunction[] {
    const methods: ExportedFunction[] = [];
    for (const member of declaration.members) {
        const isMethod = compiler.typescript.isMethodDeclaration(member);
        if (!isMethod)
            continue;
        const hasBody = member.body !== undefined;
        if (!hasBody)
            continue;
        const isHidden = isHiddenMember(compiler, member);
        if (!isHidden)
            methods.push({ functionName: `${name}.${member.name.getText()}`, nodes: [declaration, member] });
    }
    return methods;
}

function findFunctionNode(compiler: Compiler, node: ts.Node): ts.Node | undefined {
    const { typescript } = compiler;
    const isMethod = typescript.isMethodDeclaration(node);
    if (isMethod)
        return node;
    const isAssignment = typescript.isPropertyAssignment(node);
    if (isAssignment)
        return findFunctionNode(compiler, node.initializer);
    const isArrow = typescript.isArrowFunction(node);
    const isFunctionExpression = typescript.isFunctionExpression(node);
    const isInline = isArrow || isFunctionExpression;
    if (isInline)
        return node;
    return findReferencedFunctionNode(compiler, node);
}

function findReferencedFunctionNode(compiler: Compiler, node: ts.Node): ts.Node | undefined {
    const { typescript } = compiler;
    const isIdentifier = typescript.isIdentifier(node);
    const isShorthand = typescript.isShorthandPropertyAssignment(node);
    const isReference = isIdentifier || isShorthand;
    if (!isReference)
        return undefined;
    const symbol = isIdentifier ? getSymbol(compiler, node) : compiler.checker.getShorthandAssignmentValueSymbol(node);
    const declaration = symbol?.valueDeclaration;
    if (declaration === undefined)
        return undefined;
    return findDeclaredFunctionNode(compiler, declaration);
}

function findDeclaredFunctionNode(compiler: Compiler, declaration: ts.Declaration): ts.Node | undefined {
    const { typescript } = compiler;
    const isFunction = typescript.isFunctionDeclaration(declaration);
    if (isFunction)
        return declaration;
    const isVariable = typescript.isVariableDeclaration(declaration);
    const initializer = isVariable ? (declaration as ts.VariableDeclaration).initializer : undefined;
    return initializer === undefined ? undefined : findFunctionNode(compiler, initializer);
}

function listObjectFunctions(compiler: Compiler, name: string, object: ts.ObjectLiteralExpression): ExportedFunction[] {
    const functions: ExportedFunction[] = [];
    for (const property of object.properties) {
        const node = findFunctionNode(compiler, property);
        if (node !== undefined)
            functions.push({ functionName: `${name}.${property.name!.getText()}`, nodes: [node] });
    }
    return functions;
}

function listValueFunctions(compiler: Compiler, name: string, value: ts.Expression): ExportedFunction[] {
    const { typescript } = compiler;
    const isObject = typescript.isObjectLiteralExpression(value);
    if (isObject)
        return listObjectFunctions(compiler, name, value);
    const isClass = typescript.isClassExpression(value);
    if (isClass)
        return listClassMethods(compiler, name, value);
    const node = findFunctionNode(compiler, value);
    return node === undefined ? [] : [{ functionName: name, nodes: [node] }];
}

function listDeclarationFunctions(compiler: Compiler, exportName: string, declaration: ts.Declaration): ExportedFunction[] {
    const { typescript } = compiler;
    const ownName = (declaration as ts.FunctionDeclaration).name?.getText();
    const name = exportName === "default" ? ownName ?? exportName : exportName;
    const isFunction = typescript.isFunctionDeclaration(declaration);
    if (isFunction)
        return declaration.body === undefined ? [] : [{ functionName: name, nodes: [declaration] }];
    const isClass = typescript.isClassDeclaration(declaration);
    if (isClass)
        return listClassMethods(compiler, name, declaration);
    return listValueDeclarationFunctions(compiler, name, declaration);
}

function listValueDeclarationFunctions(compiler: Compiler, name: string, declaration: ts.Declaration): ExportedFunction[] {
    const { typescript } = compiler;
    const isDefaultValue = typescript.isExportAssignment(declaration);
    if (isDefaultValue)
        return listValueFunctions(compiler, name, declaration.expression);
    const isVariable = typescript.isVariableDeclaration(declaration);
    if (isVariable)
        return declaration.initializer === undefined ? [] : listValueFunctions(compiler, name, declaration.initializer);
    return [];
}

// A re-export is not listed: the file that declares the function owns it.
function listOwnDeclarations(compiler: Compiler, exported: ts.Symbol, sourceFile: ts.SourceFile): ts.Declaration[] {
    const declaration = exported.declarations?.[0];
    if (declaration === undefined)
        return [];
    const isElsewhere = declaration.getSourceFile() !== sourceFile;
    if (isElsewhere)
        return [];
    const isSpecifier = compiler.typescript.isExportSpecifier(declaration);
    if (!isSpecifier)
        return [...exported.declarations!];
    return listSpecifierTargets(compiler, declaration, sourceFile);
}

function listSpecifierTargets(compiler: Compiler, declaration: ts.ExportSpecifier, sourceFile: ts.SourceFile): ts.Declaration[] {
    const isReExport = declaration.parent.parent.moduleSpecifier !== undefined;
    if (isReExport)
        return [];
    const local = compiler.checker.getExportSpecifierLocalTargetSymbol(declaration);
    return listOwnTargets(compiler, local, sourceFile);
}

function listOwnTargets(compiler: Compiler, local: ts.Symbol | undefined, sourceFile: ts.SourceFile): ts.Declaration[] {
    const declarations: ts.Declaration[] = [];
    for (const target of local?.declarations ?? []) {
        const isInThisFile = target.getSourceFile() === sourceFile;
        const isImported = compiler.typescript.isImportSpecifier(target);
        const isOwn = isInThisFile && !isImported;
        if (isOwn)
            declarations.push(target);
    }
    return declarations;
}

export function listExportedFunctions(compiler: Compiler, sourceFile: ts.SourceFile): ExportedFunction[] {
    const moduleSymbol = compiler.checker.getSymbolAtLocation(sourceFile);
    if (moduleSymbol === undefined)
        return [];
    const functions: ExportedFunction[] = [];
    for (const exported of compiler.checker.getExportsOfModule(moduleSymbol)) {
        for (const declaration of listOwnDeclarations(compiler, exported, sourceFile))
            functions.push(...listDeclarationFunctions(compiler, exported.name, declaration));
    }
    return functions;
}
