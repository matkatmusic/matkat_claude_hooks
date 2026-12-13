// Finds the comments of a file and masks them.
import ts from "typescript";

type TextRange = [number, number];

// A slash after one of these is a division, not the start of a regex.
function isDivisionBefore(previousKind: ts.SyntaxKind): boolean {
    const kinds = [ts.SyntaxKind.Identifier, ts.SyntaxKind.NumericLiteral, ts.SyntaxKind.StringLiteral, ts.SyntaxKind.CloseParenToken, ts.SyntaxKind.CloseBracketToken, ts.SyntaxKind.CloseBraceToken, ts.SyntaxKind.ThisKeyword];
    return kinds.includes(previousKind);
}

// Tracks the braces. The text after a template expression needs a second scan.
function scanBraceToken(scanner: ts.Scanner, braceStack: string[], firstKind: ts.SyntaxKind): ts.SyntaxKind {
    let kind = firstKind;
    if (kind === ts.SyntaxKind.OpenBraceToken)
        braceStack.push("{");
    if (kind === ts.SyntaxKind.TemplateHead)
        braceStack.push("${");
    if (kind === ts.SyntaxKind.CloseBraceToken) {
        const isTemplateExpression = braceStack.pop() === "${";
        if (isTemplateExpression)
            kind = scanner.reScanTemplateToken(false);
        if (kind === ts.SyntaxKind.TemplateMiddle)
            braceStack.push("${");
    }
    return kind;
}

// Scans one token. A regex needs a second scan.
function scanToken(scanner: ts.Scanner, braceStack: string[], previousKind: ts.SyntaxKind): ts.SyntaxKind {
    let kind = scanner.scan();
    const isSlash = kind === ts.SyntaxKind.SlashToken || kind === ts.SyntaxKind.SlashEqualsToken;
    if (isSlash) {
        const isDivision = isDivisionBefore(previousKind);
        if (!isDivision)
            kind = scanner.reScanSlashToken();
    }
    return scanBraceToken(scanner, braceStack, kind);
}

function isCommentKind(kind: ts.SyntaxKind): boolean {
    return kind === ts.SyntaxKind.SingleLineCommentTrivia || kind === ts.SyntaxKind.MultiLineCommentTrivia;
}

function isSignificantKind(kind: ts.SyntaxKind): boolean {
    const isComment = isCommentKind(kind);
    const isSpace = kind === ts.SyntaxKind.WhitespaceTrivia || kind === ts.SyntaxKind.NewLineTrivia;
    const isNotComment = !isComment;
    const isNotSpace = !isSpace;
    return isNotComment && isNotSpace;
}

function listScriptCommentRanges(text: string): TextRange[] {
    const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text);
    const braceStack: string[] = [];
    const ranges: TextRange[] = [];
    let previousKind = ts.SyntaxKind.Unknown;
    for (let kind = scanToken(scanner, braceStack, previousKind); kind !== ts.SyntaxKind.EndOfFileToken; kind = scanToken(scanner, braceStack, previousKind)) {
        const isComment = isCommentKind(kind);
        if (isComment)
            ranges.push([scanner.getTokenStart(), scanner.getTokenEnd()]);
        const isSignificant = isSignificantKind(kind);
        if (isSignificant)
            previousKind = kind;
    }
    return ranges;
}

// The first group of the pattern is the comment.
function listGroupRanges(text: string, pattern: RegExp): TextRange[] {
    const ranges: TextRange[] = [];
    for (const match of text.matchAll(pattern)) {
        const isComment = match[1] !== undefined;
        if (isComment)
            ranges.push([match.index, match.index + match[1].length]);
    }
    return ranges;
}

function isScriptFile(filePath: string): boolean {
    const scriptPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
    return scriptPattern.test(filePath);
}

// The comments of a file type that a pattern can find.
function listPatternCommentRanges(filePath: string, text: string): TextRange[] {
    const isPythonFile = filePath.endsWith(".py");
    if (isPythonFile)
        return listGroupRanges(text, /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|(#[^\n]*)/g);
    const isHtml = filePath.endsWith(".html");
    if (isHtml)
        return listGroupRanges(text, /(<!--[\s\S]*?-->)/g);
    const isHashComment = filePath.endsWith(".toml") || filePath.endsWith(".sh");
    if (isHashComment)
        return listGroupRanges(text, /"(?:[^"\\\n]|\\.)*"|'[^'\n]*'|(#[^\n]*)/g);
    return [];
}

export function listCommentRanges(filePath: string, text: string): TextRange[] {
    const isScript = isScriptFile(filePath);
    if (isScript)
        return listScriptCommentRanges(text);
    const isMarkdown = filePath.endsWith(".md");
    if (isMarkdown)
        return [[0, text.length]];
    return listPatternCommentRanges(filePath, text);
}

// The same length as the text: a comment turns into spaces, so every place stays right.
export function hideRanges(text: string, ranges: TextRange[]): string {
    let masked = "";
    let position = 0;
    for (const [start, end] of ranges) {
        masked += text.slice(position, start) + text.slice(start, end).replace(/[^\n]/g, " ");
        position = end;
    }
    return masked + text.slice(position);
}
