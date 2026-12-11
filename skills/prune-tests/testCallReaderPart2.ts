import ts from "typescript";
import { SupportedCall, isTestCall, getUnreadFormWhy, readStatement, readTestBody } from "./testCallReader.ts";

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
