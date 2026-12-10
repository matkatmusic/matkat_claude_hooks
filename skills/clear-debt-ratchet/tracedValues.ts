// Follows parameters, values and names that stand for functions.
import type ts from "typescript";
import { findParameter, getInnerValue, getRoot, type Bindings } from "./callOrigins.ts";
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
