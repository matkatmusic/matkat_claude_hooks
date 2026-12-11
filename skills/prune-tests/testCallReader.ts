// Reads one test(...) or it(...) call: its title, its body and the function it names.
import ts from "typescript";
import { containsLineSeparator, isAloneOnItsLines } from "./testSourceNodes.ts";

export interface SupportedCall {
    statement: ts.ExpressionStatement;
    title: string;
    body: ts.Node;
    declaration: ts.FunctionDeclaration | undefined;
}

export function isTestCall(node: ts.Node): node is ts.CallExpression {
    const isCall = ts.isCallExpression(node);
    if (!isCall)
        return false;
    const isName = ts.isIdentifier(node.expression);
    if (!isName)
        return false;
    const name = (node.expression as ts.Identifier).text;
    const isTest = name === "test";
    const isIt = name === "it";
    return isTest || isIt;
}

function isCallWrapper(node: ts.Node): boolean {
    const isAwait = ts.isAwaitExpression(node);
    const isVoid = ts.isVoidExpression(node);
    return isAwait || isVoid;
}

function findCallStatement(call: ts.CallExpression): ts.ExpressionStatement | undefined {
    let node: ts.Node = call.parent;
    while (isCallWrapper(node))
        node = node.parent;
    const isStatement = ts.isExpressionStatement(node);
    const isInList = (node.parent as Partial<ts.Block>).statements !== undefined;
    const isRemovable = isStatement && isInList;
    return isRemovable ? (node as ts.ExpressionStatement) : undefined;
}

function findInStatements(scope: ts.Node, name: string): ts.FunctionDeclaration | undefined {
    const statements = (scope as Partial<ts.Block>).statements ?? [];
    for (const statement of statements) {
        const isFunction = ts.isFunctionDeclaration(statement);
        if (!isFunction)
            continue;
        const isNamed = statement.name?.text === name;
        const hasBody = statement.body !== undefined;
        const isFound = isNamed && hasBody;
        if (isFound)
            return statement;
    }
    return undefined;
}

// The nearest scope wins, as it does when the code runs.
function findFunction(call: ts.CallExpression, name: string): ts.FunctionDeclaration | undefined {
    for (let scope: ts.Node = call.parent; scope !== undefined; scope = scope.parent) {
        const declaration = findInStatements(scope, name);
        if (declaration !== undefined)
            return declaration;
    }
    return undefined;
}

type TestBody = Pick<SupportedCall, "body" | "declaration">;

function isInlineFunction(argument: ts.Node): argument is ts.ArrowFunction | ts.FunctionExpression {
    const isArrow = ts.isArrowFunction(argument);
    const isFunction = ts.isFunctionExpression(argument);
    return isArrow || isFunction;
}

// A text result says why the call is unsupported.
function readNamedBody(call: ts.CallExpression, argument: ts.Expression | undefined): TestBody | string {
    const isName = argument !== undefined && ts.isIdentifier(argument);
    if (!isName)
        return "second argument is not a function name";
    const declaration = findFunction(call, argument.text);
    if (declaration === undefined)
        return "function is not in this file";
    return { body: declaration.body!, declaration };
}

// The function follows the title, or an options object such as { timeout }.
export function getTestFunction(call: ts.CallExpression): ts.Expression | undefined {
    const [, second, third] = call.arguments;
    const hasOptions = second !== undefined && ts.isObjectLiteralExpression(second);
    return hasOptions ? third : second;
}

function readTestBody(call: ts.CallExpression): TestBody | string {
    const argument = getTestFunction(call);
    const isInline = argument !== undefined && isInlineFunction(argument);
    if (isInline)
        return { body: argument.body, declaration: undefined };
    return readNamedBody(call, argument);
}

function readStatement(call: ts.CallExpression, source: ts.SourceFile): ts.ExpressionStatement | string {
    const statement = findCallStatement(call);
    if (statement === undefined)
        return "test call is not a statement";
    const hasSeparator = containsLineSeparator(statement);
    if (hasSeparator)
        return "test holds a line separator character";
    const isAlone = isAloneOnItsLines(statement, source);
    return isAlone ? statement : "test call shares a line with other code";
}

// Such as test.skip or describe.each. A method such as it.next() is not a test form.
function getMemberFormWhy(callee: ts.PropertyAccessExpression): string | undefined {
    const modifierNames = ["skip", "only", "each", "todo", "if", "skipIf", "todoIf", "concurrent", "serial", "failing"];
    const [root, modifier] = callee.getText().split(".");
    const isDescribe = root === "describe";
    if (isDescribe)
        return "describe block";
    const isTestRoot = root === "test" || root === "it";
    const isModifier = modifierNames.includes(modifier);
    const isTestForm = isTestRoot && isModifier;
    return isTestForm ? `${callee.getText()} form` : undefined;
}

// Calls that group or run tests and are not read. The user sees them in the final list.
function getUnreadFormWhy(node: ts.Node): string | undefined {
    const isCall = ts.isCallExpression(node);
    if (!isCall)
        return undefined;
    const callee = node.expression;
    const isMember = ts.isPropertyAccessExpression(callee);
    if (isMember)
        return getMemberFormWhy(callee);
    const isDescribe = ts.isIdentifier(callee) && callee.text === "describe";
    return isDescribe ? "describe block" : undefined;
}

// A text result says why a call is unsupported. Undefined: the node is not a test.
export function readTestNode(node: ts.Node, source: ts.SourceFile): SupportedCall | string | undefined {
    const isTest = isTestCall(node);
    if (isTest)
        return readTestCall(node, source);
    return getUnreadFormWhy(node);
}

function readTestCall(call: ts.CallExpression, source: ts.SourceFile): SupportedCall | string {
    const title = call.arguments[0];
    const hasPlainTitle = title !== undefined && ts.isStringLiteral(title);
    if (!hasPlainTitle)
        return "title is not a plain string";
    const statement = readStatement(call, source);
    if (typeof statement === "string")
        return statement;
    const testBody = readTestBody(call);
    if (typeof testBody === "string")
        return testBody;
    return { statement, title: title.text, ...testBody };
}
