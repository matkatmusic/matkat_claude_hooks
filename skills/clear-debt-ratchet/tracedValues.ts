// Follows parameters, values and names that stand for functions.
import type ts from "typescript";
import { findParameter, getInnerValue, getRoot, getSymbol, type Bindings } from "./callOrigins.ts";
import type { CallTracer } from "./callTracer.ts";
import { scanCallee } from "./tracedCallees.ts";
import { BlockReason } from "./sourceFacts.ts";

export function storeArguments(tracer: CallTracer, declaration: ts.SignatureDeclaration, args: readonly ts.Expression[]): void {
    for (let index = 0; index < declaration.parameters.length; index++) {
        const parameter = declaration.parameters[index];
        const argument = args[index] ?? parameter.initializer;
        const symbol = tracer.compiler.checker.getSymbolAtLocation(parameter.name);
        if (symbol === undefined)
            continue;
        if (argument === undefined)
            continue;
        // A parameter that is handed on to itself keeps its first argument.
        const isSelf = tracer.compiler.checker.getSymbolAtLocation(argument) === symbol;
        if (!isSelf)
            tracer.argumentByParameter.set(symbol, argument);
    }
}

export function isSupplied(tracer: CallTracer, expression: ts.Expression, seen: Set<ts.Symbol> = new Set()): boolean {
    const root = getRoot(tracer.compiler, expression);
    const parameter = findParameter(tracer.compiler, root);
    if (parameter === undefined)
        return false;
    const isOwn = tracer.suppliedFunctions.has(parameter.parent);
    if (isOwn)
        return true;
    return isSuppliedByArgument(tracer, root, seen);
}

function isSuppliedByArgument(tracer: CallTracer, root: ts.Expression, seen: Set<ts.Symbol>): boolean {
    const symbol = tracer.compiler.checker.getSymbolAtLocation(root)!;
    const argument = tracer.argumentByParameter.get(symbol);
    if (argument === undefined)
        return false;
    const isSeen = seen.has(symbol);
    if (isSeen)
        return false;
    seen.add(symbol);
    return isSupplied(tracer, argument, seen);
}

// A name that leads back to itself has no value to follow.
function scanReferenceUnlessActive(tracer: CallTracer, reference: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const isActive = tracer.activeReferences.has(reference);
    if (isActive)
        return;
    tracer.activeReferences.add(reference);
    scanCallee(tracer, reference, args, bindings);
    tracer.activeReferences.delete(reference);
}

export function scanValue(tracer: CallTracer, initializer: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const { typescript } = tracer.compiler;
    const value = getInnerValue(tracer.compiler, initializer);
    const isArrow = typescript.isArrowFunction(value);
    const isFunctionExpression = typescript.isFunctionExpression(value);
    const isInline = isArrow || isFunctionExpression;
    if (isInline)
        return tracer.scanFunction(value as ts.ArrowFunction, args, bindings);
    const isClass = typescript.isClassExpression(value);
    if (isClass)
        return tracer.scanClass(value, args, bindings);
    scanReferenceValue(tracer, value, args, bindings);
}

function scanReferenceValue(tracer: CallTracer, value: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const { typescript } = tracer.compiler;
    const isIdentifier = typescript.isIdentifier(value);
    const isMember = typescript.isPropertyAccessExpression(value);
    const isReference = isIdentifier || isMember;
    if (isReference)
        return scanReferenceUnlessActive(tracer, value, args, bindings);
    tracer.reasons.add(BlockReason.Untraced);
}

// A function that is used as a value, such as a named callback, counts as a call of it.
export function scanReference(tracer: CallTracer, name: ts.Identifier): void {
    const { typescript, checker } = tracer.compiler;
    const parent = name.parent;
    const isShorthand = typescript.isShorthandPropertyAssignment(parent);
    const isDeclaration = isDeclarationName(tracer, name);
    const isIdle = isCalleeOrIdleOnImport(tracer, name);
    const isSkipped = isDeclaration || isIdle;
    if (isSkipped)
        return;
    const symbol = isShorthand ? checker.getShorthandAssignmentValueSymbol(parent) : getSymbol(tracer.compiler, name);
    for (const declaration of symbol?.declarations ?? [])
        scanUsedFunction(tracer, declaration);
}

function isDeclarationName(tracer: CallTracer, name: ts.Identifier): boolean {
    const { typescript } = tracer.compiler;
    const parent = name.parent;
    const isShorthand = typescript.isShorthandPropertyAssignment(parent);
    const isAccess = typescript.isPropertyAccessExpression(parent);
    const isNameOfParent = (parent as ts.NamedDeclaration).name === name;
    return !isShorthand && !isAccess && isNameOfParent;
}

function findUsedNode(tracer: CallTracer, name: ts.Identifier): ts.Node {
    const { typescript } = tracer.compiler;
    const parent = name.parent;
    const isAccess = typescript.isPropertyAccessExpression(parent);
    const isNameOfParent = (parent as ts.NamedDeclaration).name === name;
    const isMemberName = isAccess && isNameOfParent;
    return isMemberName ? parent : name;
}

function isCalleeOrIdleOnImport(tracer: CallTracer, name: ts.Identifier): boolean {
    const { typescript } = tracer.compiler;
    const used = findUsedNode(tracer, name);
    const call = used.parent;
    const isCall = typescript.isCallExpression(call);
    const isConstruction = typescript.isNewExpression(call);
    const isInvocation = isCall || isConstruction;
    const isInCalleePlace = (call as ts.CallExpression).expression === used;
    const isCallee = isInvocation && isInCalleePlace;
    // On import, only a function that is handed to a call can run.
    const isIdleValue = tracer.runsOnImport && !isCall;
    return isCallee || isIdleValue;
}

function scanUsedFunction(tracer: CallTracer, declaration: ts.Declaration): void {
    const { typescript } = tracer.compiler;
    const isFromLibrary = declaration.getSourceFile().isDeclarationFile;
    if (isFromLibrary)
        return;
    const isFunction = typescript.isFunctionDeclaration(declaration);
    const isMethod = typescript.isMethodDeclaration(declaration);
    const isRunnable = isFunction || isMethod;
    if (isRunnable)
        return tracer.scanFunction(declaration as ts.FunctionDeclaration, [], new Map());
    scanUsedVariable(tracer, declaration);
}

function scanUsedVariable(tracer: CallTracer, declaration: ts.Declaration): void {
    const { typescript } = tracer.compiler;
    const isVariable = typescript.isVariableDeclaration(declaration);
    const isAssignment = typescript.isPropertyAssignment(declaration);
    const holdsValue = isVariable || isAssignment;
    const declared = holdsValue ? (declaration as ts.VariableDeclaration).initializer : undefined;
    if (declared === undefined)
        return;
    const initializer = getInnerValue(tracer.compiler, declared);
    const isArrow = typescript.isArrowFunction(initializer);
    const isFunctionExpression = typescript.isFunctionExpression(initializer);
    const isInline = isArrow || isFunctionExpression;
    if (isInline)
        tracer.scanFunction(initializer as ts.ArrowFunction, [], new Map());
}
