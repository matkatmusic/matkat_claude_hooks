import { extname } from "node:path";
import type ts from "typescript";
import { isPythonFile } from "../debt-ratchet/debtPython.ts";
import { listPythonCommentLines } from "./pythonCommentText.ts";

// ponytail: strings inside HTML `<script>` blocks are not covered; parse those blocks if one breaks.
function getScriptPathPattern(): RegExp {
    return /\.[cm]?[jt]sx?$/;
}

function getCommentCandidatePattern(): RegExp {
    return /^\s*(\/\/|\/\*|<!--)/;
}

// Loading is slow, so only a script file with a comment pays it. `require` keeps every caller synchronous.
function loadTypescript(): typeof ts {
    return require("typescript");
}

interface StringScan {
    typescript: typeof ts;
    sourceFile: ts.SourceFile;
    stringKinds: ts.SyntaxKind[];
    lineStarts: number[];
    lineIndexes: Set<number>;
}

function containsCommentCandidate(lines: string[]): boolean {
    for (const line of lines) {
        const isCommentCandidate = getCommentCandidatePattern().test(line);
        if (isCommentCandidate)
            return true;
    }
    return false;
}

function listStringKinds(typescript: typeof ts): ts.SyntaxKind[] {
    return [
        typescript.SyntaxKind.StringLiteral, typescript.SyntaxKind.NoSubstitutionTemplateLiteral,
        typescript.SyntaxKind.TemplateHead, typescript.SyntaxKind.TemplateMiddle,
        typescript.SyntaxKind.TemplateTail, typescript.SyntaxKind.JsxText,
    ];
}

function listLineStarts(lines: string[]): number[] {
    const lineStarts: number[] = [];
    let offset = 0;
    for (const line of lines) {
        lineStarts.push(offset);
        offset += line.length + 1;
    }
    return lineStarts;
}

function addLineIndexesInsideString(scan: StringScan, node: ts.Node): void {
    // JsxText starts at `pos`: getStart() would read its leading `//` text as a comment.
    const isJsxText = node.kind === scan.typescript.SyntaxKind.JsxText;
    const start = isJsxText ? node.pos : node.getStart(scan.sourceFile);
    for (let n = 0; n < scan.lineStarts.length; n += 1) {
        const startsAfterOpen = scan.lineStarts[n] > start;
        const startsBeforeClose = scan.lineStarts[n] < node.end;
        const isInside = startsAfterOpen && startsBeforeClose;
        if (isInside)
            scan.lineIndexes.add(n);
    }
}

function createStringScanner(scan: StringScan): (node: ts.Node) => void {
    function scanNode(node: ts.Node): void {
        const isString = scan.stringKinds.includes(node.kind);
        if (isString)
            addLineIndexesInsideString(scan, node);
        scan.typescript.forEachChild(node, scanNode);
    }
    return scanNode;
}

export function listLineIndexesInsideStrings(path: string, lines: string[]): Set<number> {
    const lineIndexes = new Set<number>();
    const isScript = getScriptPathPattern().test(path);
    if (!isScript)
        return lineIndexes;
    const hasCommentCandidate = containsCommentCandidate(lines);
    if (!hasCommentCandidate)
        return lineIndexes;
    const typescript = loadTypescript();
    const sourceFile = typescript.createSourceFile(path, lines.join("\n"), typescript.ScriptTarget.Latest);
    const scan: StringScan = { typescript, sourceFile, stringKinds: listStringKinds(typescript), lineStarts: listLineStarts(lines), lineIndexes };
    const scanNode = createStringScanner(scan);
    scanNode(sourceFile);
    return lineIndexes;
}

function countSyntaxErrors(path: string, source: string): number {
    // Only the extension is passed on: transpileModule crashes on a `.d.ts` name.
    const fileName = `joined${extname(path)}`;
    return loadTypescript().transpileModule(source, { fileName, reportDiagnostics: true }).diagnostics!.length;
}

function createBrokenParseError(path: string): Error {
    return new Error(`The comment join breaks the parse, so the file keeps its old text: ${path}`);
}

function assertJoinKeepsPythonTree(path: string, source: string, joined: string): void {
    const isPython = isPythonFile(path);
    if (!isPython)
        return;
    const treeBefore = listPythonCommentLines(source).tree;
    const treeAfter = listPythonCommentLines(joined).tree;
    const keepsTree = treeBefore === treeAfter;
    if (!keepsTree)
        throw createBrokenParseError(path);
}

export function assertJoinKeepsParse(path: string, source: string, joined: string): void {
    assertJoinKeepsPythonTree(path, source, joined);
    const isScript = getScriptPathPattern().test(path);
    if (!isScript)
        return;
    const parsedBefore = countSyntaxErrors(path, source) === 0;
    if (!parsedBefore)
        return;
    const parsesAfter = countSyntaxErrors(path, joined) === 0;
    if (!parsesAfter)
        // throw new Error(`The comment join breaks the parse, so the file keeps its old text: ${path}`);
        throw createBrokenParseError(path);
}
