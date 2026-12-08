// The function node that an object property or a value stands for.
import type ts from "typescript";
import { getSymbol, type Compiler } from "./callOrigins.ts";

export function findFunctionNode(compiler: Compiler, node: ts.Node): ts.Node | undefined {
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
