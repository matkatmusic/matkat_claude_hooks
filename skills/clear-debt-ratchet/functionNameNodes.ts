// Finds the one function a pick names, at any depth: a method or a function inside a function too.
import type ts from "typescript";
import type { Compiler } from "./callOrigins.ts";
import { RefusedRenameError } from "./refusedRenameError.ts";

function isFunctionValue(typescript: typeof ts, value: ts.Node | undefined): boolean {
    if (value === undefined)
        return false;
    return typescript.isArrowFunction(value) || typescript.isFunctionExpression(value);
}

function isFunctionDeclarationNode(typescript: typeof ts, node: ts.Node): boolean {
    if (typescript.isFunctionDeclaration(node))
        return true;
    if (typescript.isMethodDeclaration(node))
        return true;
    const hasValue = typescript.isVariableDeclaration(node) || typescript.isPropertyAssignment(node);
    if (hasValue)
        return isFunctionValue(typescript, node.initializer);
    if (typescript.isPropertyDeclaration(node))
        return isFunctionValue(typescript, node.initializer);
    return false;
}

function addFunctionNameNodes(typescript: typeof ts, oldName: string, found: ts.DeclarationName[], node: ts.Node): void {
    if (isFunctionDeclarationNode(typescript, node)) {
        const nameNode = typescript.getNameOfDeclaration(node as ts.Declaration);
        if (nameNode?.getText() === oldName)
            found.push(nameNode);
    }
    typescript.forEachChild(node, addFunctionNameNodes.bind(null, typescript, oldName, found));
}

// An overload signature, a declare and an abstract method have no body.
function isBodyless(typescript: typeof ts, node: ts.Node): boolean {
    const isSignatureKind = typescript.isFunctionDeclaration(node) || typescript.isMethodDeclaration(node);
    if (!isSignatureKind)
        return false;
    return (node as ts.FunctionLikeDeclaration).body === undefined;
}

export function addDefinitionNameNodes(typescript: typeof ts, found: ts.DeclarationName[], node: ts.Node): void {
    if (isFunctionDeclarationNode(typescript, node)) {
        const nameNode = typescript.getNameOfDeclaration(node as ts.Declaration);
        const isDefinition = nameNode !== undefined && !isBodyless(typescript, node);
        if (isDefinition)
            found.push(nameNode!);
    }
    typescript.forEachChild(node, addDefinitionNameNodes.bind(null, typescript, found));
}

export function getLineOfNode(node: ts.Node): number {
    return node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;
}

export function findPickedNameNode(compiler: Compiler, sourceFile: ts.SourceFile, oldName: string, line: number | undefined): ts.DeclarationName {
    const found: ts.DeclarationName[] = [];
    addFunctionNameNodes(compiler.typescript, oldName, found, sourceFile);
    const picked: ts.DeclarationName[] = [];
    for (const nameNode of found) {
        const isPicked = line === undefined || getLineOfNode(nameNode) === line;
        if (isPicked)
            picked.push(nameNode);
    }
    if (picked.length === 0)
        throw new RefusedRenameError(`${sourceFile.fileName} exports no function ${oldName}`);
    if (picked.length > 1)
        throw new RefusedRenameError(`${sourceFile.fileName} has ${oldName} more than once: give the line`);
    return picked[0];
}

// The function or class that holds the declaration. None: the declaration is at the top level.
export function findOwner(typescript: typeof ts, nameNode: ts.Node): ts.Node | undefined {
    let node: ts.Node | undefined = nameNode.parent.parent;
    while (node !== undefined) {
        const isOwner = typescript.isFunctionLike(node) || typescript.isClassLike(node);
        if (isOwner)
            return node;
        node = node.parent;
    }
    return undefined;
}

export function validateNameIsUnused(typescript: typeof ts, newName: string, node: ts.Node): void {
    const isName = typescript.isIdentifier(node) && node.text === newName;
    if (isName)
        throw new RefusedRenameError(`${node.getSourceFile().fileName} already has the name ${newName}`);
    typescript.forEachChild(node, validateNameIsUnused.bind(null, typescript, newName));
}

// the class itself, and each type that it extends or implements
function listClassTypes(checker: ts.TypeChecker, classNode: ts.ClassLikeDeclaration): ts.Type[] {
    const types = [checker.getTypeAtLocation(classNode)];
    for (const clause of classNode.heritageClauses ?? []) {
        for (const heritage of clause.types)
            types.push(checker.getTypeAtLocation(heritage));
    }
    return types;
}

// A method that a library type declares must keep its name.
export function validateMethodIsOwn(compiler: Compiler, nameNode: ts.DeclarationName, repoFiles: string[]): void {
    const { typescript, checker } = compiler;
    const method = nameNode.parent;
    const isClassMethod = typescript.isMethodDeclaration(method) && typescript.isClassLike(method.parent);
    if (!isClassMethod)
        return;
    for (const type of listClassTypes(checker, method.parent as ts.ClassLikeDeclaration)) {
        const declarations = checker.getPropertyOfType(type, nameNode.getText())?.declarations ?? [];
        for (const declaration of declarations)
            validateDeclarationIsOwn(declaration, nameNode.getText(), repoFiles);
    }
    validateObjectMember(nameNode);
}

function validateDeclarationIsOwn(declaration: ts.Declaration, name: string, repoFiles: string[]): void {
    const isLibraryDeclaration = !repoFiles.includes(declaration.getSourceFile().fileName);
    if (isLibraryDeclaration)
        throw new RefusedRenameError(`A library type declares ${name}. Rename it by hand.`);
}

// toString and valueOf run without a call in the source
function validateObjectMember(nameNode: ts.DeclarationName): void {
    const name = nameNode.getText();
    if (name in Object.prototype)
        throw new RefusedRenameError(`${name} is a member of each object. Rename it by hand.`);
}
