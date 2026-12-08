// Follows a called expression to the code that it runs.
import type ts from "typescript";
import { findParameter, getRoot, getSymbol, isDeclaredByLibrary, isGlobalName, type Bindings } from "./callOrigins.ts";
import type { CallTracer } from "./callTracer.ts";
import { findModule } from "./moduleOrigins.ts";
import { isSupplied, scanValue } from "./tracedValues.ts";
import { BlockReason } from "./sourceFacts.ts";

export function scanCallee(tracer: CallTracer, callee: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const root = getRoot(tracer.compiler, callee);
    const parameter = findParameter(tracer.compiler, root);
    if (parameter !== undefined)
        return scanParameterCall(tracer, callee, root, args, bindings);
    const isDone = isCalleeAlreadyJudged(tracer, callee, root);
    if (isDone)
        return;
    scanCalleeCode(tracer, callee, args, bindings);
}

function isCalleeAlreadyJudged(tracer: CallTracer, callee: ts.Expression, root: ts.Expression): boolean {
    const { typescript } = tracer.compiler;
    // A package or global call is already judged.
    const isImported = findModule(tracer.compiler, root) !== undefined;
    const isGlobal = isGlobalName(tracer.compiler, root);
    const isSuper = callee.kind === typescript.SyntaxKind.SuperKeyword;
    return isImported || isGlobal || isSuper;
}

function scanCalleeCode(tracer: CallTracer, callee: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const { typescript } = tracer.compiler;
    const isParenthesized = typescript.isParenthesizedExpression(callee);
    if (isParenthesized)
        return tracer.scanNode(callee.expression, bindings);
    const isFunctionExpression = typescript.isFunctionExpression(callee);
    const isArrow = typescript.isArrowFunction(callee);
    const isInline = isFunctionExpression || isArrow;
    if (isInline)
        return tracer.scanFunction(callee as ts.ArrowFunction, args, bindings);
    scanCalleeName(tracer, callee, args, bindings);
}

function scanCalleeName(tracer: CallTracer, callee: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const { typescript } = tracer.compiler;
    const isMember = typescript.isPropertyAccessExpression(callee);
    const nameNode = isMember ? callee.name : callee;
    const isIdentifier = typescript.isIdentifier(nameNode);
    const isPrivateName = typescript.isPrivateIdentifier(nameNode);
    const isName = isIdentifier || isPrivateName;
    const symbol = isName ? getSymbol(tracer.compiler, nameNode) : undefined;
    if (symbol === undefined) {
        tracer.reasons.add(BlockReason.Untraced);
        return;
    }
    scanSymbol(tracer, symbol, args, bindings);
}

// A call on a parameter of an inner function runs what the caller handed to it.
function scanParameterCall(tracer: CallTracer, callee: ts.Expression, root: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const isFromTest = isSupplied(tracer, root);
    const isBuiltIn = isDeclaredByLibrary(tracer.compiler, callee);
    const isDone = isFromTest || isBuiltIn;
    if (isDone)
        return;
    const symbol = tracer.compiler.checker.getSymbolAtLocation(root)!;
    const argument = tracer.argumentByParameter.get(symbol);
    if (argument === undefined) {
        tracer.reasons.add(BlockReason.Untraced);
        return;
    }
    scanArgumentOfParameter(tracer, symbol, argument, callee, root, args, bindings);
}

function scanArgumentOfParameter(tracer: CallTracer, symbol: ts.Symbol, argument: ts.Expression, callee: ts.Expression, root: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const isFollowed = tracer.followedParameters.has(symbol);
    if (isFollowed)
        return;
    tracer.followedParameters.add(symbol);
    if (callee === root)
        scanValue(tracer, argument, args, bindings);
    else
        scanArgumentMember(tracer, argument, callee, args, bindings);
    tracer.followedParameters.delete(symbol);
}

function scanArgumentMember(tracer: CallTracer, argument: ts.Expression, callee: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const isMember = tracer.compiler.typescript.isPropertyAccessExpression(callee);
    const memberName = isMember ? callee.name.text : "";
    const member = tracer.compiler.checker.getTypeAtLocation(argument).getProperty(memberName);
    if (member === undefined) {
        tracer.reasons.add(BlockReason.Untraced);
        return;
    }
    scanSymbol(tracer, member, args, bindings);
}

function scanSymbol(tracer: CallTracer, symbol: ts.Symbol, args: readonly ts.Expression[], bindings: Bindings): void {
    for (const declaration of symbol.declarations ?? []) {
        const isFromLibrary = declaration.getSourceFile().isDeclarationFile;
        if (!isFromLibrary)
            scanDeclaration(tracer, declaration, args, bindings);
    }
}

function scanDeclaration(tracer: CallTracer, declaration: ts.Declaration, args: readonly ts.Expression[], bindings: Bindings): void {
    const { typescript } = tracer.compiler;
    const isFunction = typescript.isFunctionDeclaration(declaration);
    const isMethod = typescript.isMethodDeclaration(declaration);
    const isGetter = typescript.isGetAccessorDeclaration(declaration);
    const isRunnable = isFunction || isMethod || isGetter;
    if (isRunnable)
        return tracer.scanFunction(declaration as ts.FunctionDeclaration, args, bindings);
    const isClass = typescript.isClassDeclaration(declaration);
    if (isClass)
        return tracer.scanClass(declaration, args, bindings);
    scanShorthandOrValueDeclaration(tracer, declaration, args, bindings);
}

function scanShorthandOrValueDeclaration(tracer: CallTracer, declaration: ts.Declaration, args: readonly ts.Expression[], bindings: Bindings): void {
    const { typescript, checker } = tracer.compiler;
    const isShorthand = typescript.isShorthandPropertyAssignment(declaration);
    if (isShorthand) {
        const value = checker.getShorthandAssignmentValueSymbol(declaration);
        if (value !== undefined)
            return scanSymbol(tracer, value, args, bindings);
    }
    scanValueDeclaration(tracer, declaration, args, bindings);
}

function scanValueDeclaration(tracer: CallTracer, declaration: ts.Declaration, args: readonly ts.Expression[], bindings: Bindings): void {
    const { typescript } = tracer.compiler;
    const isVariable = typescript.isVariableDeclaration(declaration);
    const isAssignment = typescript.isPropertyAssignment(declaration);
    const isProperty = typescript.isPropertyDeclaration(declaration);
    const holdsValue = isVariable || isAssignment || isProperty;
    const initializer = holdsValue ? (declaration as ts.VariableDeclaration).initializer : undefined;
    if (initializer === undefined) {
        tracer.reasons.add(BlockReason.Untraced);
        return;
    }
    scanValue(tracer, initializer, args, bindings);
}
