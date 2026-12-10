// Follows a name that stands for a function and is used as a value.
import type ts from "typescript";
import { getInnerValue, getSymbol } from "./callOrigins.ts";
import type { CallTracer } from "./callTracer.ts";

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
