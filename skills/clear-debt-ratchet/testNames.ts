// Reads the test names of one file: the live ones, and the titles that are only in comments.
import ts from "typescript";

export interface LiveTest {
    // The describe names and the title, joined by spaces.
    name: string;
    title: string;
}

export function isTestWord(word: string): boolean {
    const isTest = word === "test";
    const isIt = word === "it";
    return isTest || isIt;
}

function isText(argument: ts.Expression): boolean {
    const isString = ts.isStringLiteralLike(argument);
    const isTemplate = ts.isTemplateExpression(argument);
    return isString || isTemplate;
}

export function readTitle(argument: ts.Expression): string {
    const isString = ts.isStringLiteralLike(argument);
    if (isString)
        return argument.text;
    const isTemplate = ts.isTemplateExpression(argument);
    return isTemplate ? argument.getText().slice(1, -1) : argument.getText();
}

// A member call such as t.test needs a text title: a regex also has a test method.
function isTestMember(call: ts.CallExpression): boolean {
    const callee = call.expression;
    const isMember = ts.isPropertyAccessExpression(callee);
    if (!isMember)
        return false;
    const hasTestName = isTestWord(callee.name.text);
    if (!hasTestName)
        return false;
    return isText(call.arguments[0]);
}

export function isTestCall(call: ts.CallExpression): boolean {
    const hasBody = call.arguments.length > 1;
    if (!hasBody)
        return false;
    const callee = call.expression;
    const isPlainName = ts.isIdentifier(callee);
    return isPlainName ? isTestWord(callee.text) : isTestMember(call);
}

function isOffProperty(property: ts.ObjectLiteralElementLike): boolean {
    const name = property.name?.getText();
    const isOffName = name === "skip" || name === "todo";
    const isFalse = property.getText().endsWith("false");
    return isOffName && !isFalse;
}

// An options object with skip or todo turns the test off.
function containsOffOption(call: ts.CallExpression): boolean {
    for (const argument of call.arguments) {
        const isOptions = ts.isObjectLiteralExpression(argument);
        if (!isOptions)
            continue;
        for (const property of argument.properties) {
            const isOff = isOffProperty(property);
            if (isOff)
                return true;
        }
    }
    return false;
}

function isDescribe(call: ts.CallExpression): boolean {
    const callee = call.expression.getText();
    return callee === "describe" || callee === "describe.only";
}

function isOffDescribe(call: ts.CallExpression): boolean {
    const callee = call.expression.getText();
    const isOffForm = callee === "describe.skip" || callee === "describe.todo";
    if (isOffForm)
        return true;
    return isDescribe(call) && containsOffOption(call);
}

// The calls around a call, the nearest one first.
function listOuterCalls(call: ts.CallExpression): ts.CallExpression[] {
    const outerCalls: ts.CallExpression[] = [];
    for (let node: ts.Node = call.parent; node !== undefined; node = node.parent) {
        const outer = node;
        const isCall = ts.isCallExpression(outer);
        if (isCall)
            outerCalls.push(outer);
    }
    return outerCalls;
}

// Undefined means: the call is in a describe block that is off.
function readDescribeNames(call: ts.CallExpression): string[] | undefined {
    const names: string[] = [];
    for (const ancestor of listOuterCalls(call)) {
        const isOff = isOffDescribe(ancestor);
        if (isOff)
            return undefined;
        const isBlock = isDescribe(ancestor);
        if (isBlock)
            names.unshift(readTitle(ancestor.arguments[0]));
    }
    return names;
}

// Undefined means: the call is not a test that runs.
export function readLiveTest(call: ts.CallExpression): LiveTest | undefined {
    const isTest = isTestCall(call);
    if (!isTest)
        return undefined;
    const hasOffOption = containsOffOption(call);
    if (hasOffOption)
        return undefined;
    const describeNames = readDescribeNames(call);
    if (describeNames === undefined)
        return undefined;
    const title = readTitle(call.arguments[0]);
    return { name: [...describeNames, title].join(" "), title };
}
