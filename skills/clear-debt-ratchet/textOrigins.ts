// Tells which text an expression holds, with the TypeScript checker.
import { basename } from "node:path";
import type ts from "typescript";
import { findVariableDeclaration, getCalledName, getInnerValue, getSymbol, type Bindings, type Compiler } from "./callOrigins.ts";
import { BlockReason } from "./sourceFacts.ts";

// `const [program] = argv` holds the first element of argv.
function findFirstElementText(compiler: Compiler, element: ts.BindingElement, bindings: Bindings): string | undefined {
    const isArrayPattern = compiler.typescript.isArrayBindingPattern(element.parent);
    const isAtStart = element.parent.elements[0] === element;
    const isFirstElement = isArrayPattern && isAtStart;
    const source = isFirstElement ? findVariableDeclaration(compiler, element)?.initializer : undefined;
    return source === undefined ? undefined : findText(compiler, source, bindings);
}

function findDeclarationText(compiler: Compiler, declaration: ts.Declaration, bindings: Bindings): string | undefined {
    const { typescript } = compiler;
    const isVariable = typescript.isVariableDeclaration(declaration);
    const isEnumMember = typescript.isEnumMember(declaration);
    const holdsValue = isVariable || isEnumMember;
    if (!holdsValue)
        return undefined;
    // A `let` or `var` can change after its first value.
    const isConstantVariable = (typescript.getCombinedNodeFlags(declaration) & typescript.NodeFlags.Const) !== 0;
    const isChangeable = isVariable && !isConstantVariable;
    if (isChangeable)
        return undefined;
    const initializer = (declaration as ts.VariableDeclaration).initializer;
    return initializer === undefined ? undefined : findText(compiler, initializer, bindings);
}

function findNameText(compiler: Compiler, name: ts.Node, bindings: Bindings): string | undefined {
    const symbol = getSymbol(compiler, name);
    if (symbol === undefined)
        return undefined;
    const isBound = bindings.has(symbol);
    if (isBound)
        return bindings.get(symbol);
    const declaration = symbol.valueDeclaration;
    if (declaration === undefined)
        return undefined;
    const isBindingElement = compiler.typescript.isBindingElement(declaration);
    if (isBindingElement)
        return findFirstElementText(compiler, declaration, bindings);
    return findDeclarationText(compiler, declaration, bindings);
}

function findObjectCommand(compiler: Compiler, object: ts.ObjectLiteralExpression, bindings: Bindings): string | undefined {
    for (const property of object.properties) {
        const isCommand = property.name?.getText() === "cmd";
        if (!isCommand)
            continue;
        const isAssignment = compiler.typescript.isPropertyAssignment(property);
        if (isAssignment)
            return findText(compiler, property.initializer, bindings);
        return findNameText(compiler, property.name!, bindings);
    }
    return undefined;
}

// The last part of `join(…, "eslint")` names the program.
function findJoinedText(compiler: Compiler, call: ts.CallExpression, bindings: Bindings): string | undefined {
    const joinName = getCalledName(compiler, call.expression);
    const isJoin = joinName === "join";
    const isResolve = joinName === "resolve";
    const isPathJoin = isJoin || isResolve;
    const lastPart = isPathJoin ? call.arguments.at(-1) : undefined;
    return lastPart === undefined ? undefined : findText(compiler, lastPart, bindings);
}

function findElementOrCallText(compiler: Compiler, value: ts.Expression, bindings: Bindings): string | undefined {
    const isElement = compiler.typescript.isElementAccessExpression(value);
    if (isElement) {
        const isFirstElement = value.argumentExpression.getText() === "0";
        return isFirstElement ? findText(compiler, value.expression, bindings) : undefined;
    }
    const isExecPath = value.getText() === "process.execPath";
    if (isExecPath)
        return "node";
    const isCall = compiler.typescript.isCallExpression(value);
    if (isCall)
        return findJoinedText(compiler, value, bindings);
    return findNameText(compiler, value, bindings);
}

function findTemplateOrObjectText(compiler: Compiler, value: ts.Expression, bindings: Bindings): string | undefined {
    const { typescript } = compiler;
    const isTemplate = typescript.isTemplateExpression(value);
    if (isTemplate) {
        const hasWholeWord = value.head.text.includes(" ");
        return hasWholeWord ? value.head.text : undefined;
    }
    const isObject = typescript.isObjectLiteralExpression(value);
    if (isObject)
        return findObjectCommand(compiler, value, bindings);
    return findElementOrCallText(compiler, value, bindings);
}

// The text of an expression when the source fixes it.
export function findText(compiler: Compiler, expression: ts.Expression, bindings: Bindings): string | undefined {
    const { typescript } = compiler;
    const value = getInnerValue(compiler, expression);
    const isLiteral = typescript.isStringLiteralLike(value);
    if (isLiteral)
        return value.text;
    const isArray = typescript.isArrayLiteralExpression(value);
    if (isArray)
        return value.elements.length === 0 ? undefined : findText(compiler, value.elements[0], bindings);
    return findTemplateOrObjectText(compiler, value, bindings);
}

export function findProgramReason(programText: string | undefined): BlockReason | undefined {
    const word = programText?.trim().split(/\s+/)[0] ?? "";
    const programName = basename(word);
    const isUnnamed = ["", "sh", "bash", "zsh", "env"].includes(programName);
    if (isUnnamed)
        return BlockReason.UnnamedProgram;
    const isBlocked = ["tmux", "claude"].includes(programName);
    if (isBlocked)
        return BlockReason.Blocked;
    return undefined;
}
