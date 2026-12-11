// Reads the parsed source of a test file: all nodes, line numbers, imports, body codes.
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import ts from "typescript";

// All nodes in source order.
export function listNodes(root: ts.Node): ts.Node[] {
    const nodes: ts.Node[] = [];
    function appendNode(node: ts.Node): void {
        nodes.push(node);
        ts.forEachChild(node, appendNode);
    }
    appendNode(root);
    return nodes;
}

// Counts "\n" only: the parser also counts U+2028, which the comment programs do not split on.
function getLineNumber(source: ts.SourceFile, position: number): number {
    return source.text.slice(0, position).split("\n").length;
}

// First and last line of the node, counted from 1.
export function getLineRange(node: ts.Node): [number, number] {
    const source = node.getSourceFile();
    return [getLineNumber(source, node.getStart(source)), getLineNumber(source, node.getEnd())];
}

// U+2028, U+2029 and a lone "\r" end a // comment, so such lines cannot be commented out.
export function containsLineSeparator(node: ts.Node): boolean {
    const text = node.getText();
    const hasLine = text.includes(String.fromCharCode(0x2028));
    const hasParagraph = text.includes(String.fromCharCode(0x2029));
    const loneReturn = /\r(?!\n)/;
    const hasReturn = loneReturn.test(text);
    return hasLine || hasParagraph || hasReturn;
}

// A // comment after the node may stay on the line. Other code may not.
export function isAloneOnItsLines(node: ts.Node, source: ts.SourceFile): boolean {
    const text = source.text;
    const lineStart = text.lastIndexOf("\n", node.getStart(source)) + 1;
    const textBefore = text.slice(lineStart, node.getStart(source)).trim();
    const textAfter = text.slice(node.getEnd()).split("\n")[0].trim();
    const isFirst = textBefore === "";
    const isEnd = textAfter === "";
    const isCommentAfter = textAfter.startsWith("//");
    const isLast = isEnd || isCommentAfter;
    return isFirst && isLast;
}

// The code does not change when the body moves or gets a new indent.
export function computeFingerprint(body: ts.Node, source: ts.SourceFile): string {
    const lines: string[] = [];
    for (const line of body.getText(source).split(/\r?\n/))
        lines.push(line.trim());
    const hash = createHash("sha256").update(lines.join("\n"));
    return hash.digest("hex").slice(0, 12);
}

// The text of an import or of await import().
function getImportedName(node: ts.Node): string | undefined {
    const isImport = ts.isImportDeclaration(node);
    if (isImport)
        return (node.moduleSpecifier as ts.StringLiteral).text;
    const isCall = ts.isCallExpression(node);
    if (!isCall)
        return undefined;
    const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
    if (!isDynamicImport)
        return undefined;
    const [argument] = node.arguments;
    const isText = ts.isStringLiteral(argument);
    return isText ? argument.text : undefined;
}

export function listImportPaths(nodes: ts.Node[], filePath: string): string[] {
    const paths = new Set<string>();
    for (const node of nodes) {
        const name = getImportedName(node);
        const isRelative = name?.startsWith(".");
        if (isRelative)
            paths.add(resolve(dirname(filePath), name!));
    }
    return [...paths].sort();
}
