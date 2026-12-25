// Lists every debt message of one .ts, .css or .html file, as the full scan counts them.
import { readFileSync, realpathSync } from "node:fs";
import { dirname } from "node:path";
import ts from "typescript";
import { applyReflowToFile } from "../../comment-length-limiter/reflowComments.ts";
import { listOverCapLines } from "../../comment-length-limiter/reflowReport.ts";
import { computeDebt } from "../../debt-ratchet/debtCompute.ts";
import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import { listStaleTwinEntries } from "../../debt-ratchet/debtSameFunctionName.ts";
import type { CheckItem } from "./checkBatch.ts";
import { buildItems, listUnparsedItems, type FileContext, type FunctionSpan } from "./listPythonCheckItems.ts";
import { listSameNameMessages } from "./listSameNameMessages.ts";
import { readRepoRoot } from "./repoFiles.ts";

function readLineOfPosition(sourceFile: ts.SourceFile, position: number): number {
    return sourceFile.getLineAndCharacterOfPosition(position).line + 1;
}

// A function type or an overload is also "function like", but has no body.
function isFunctionWithBody(node: ts.Node): node is ts.FunctionLikeDeclaration {
    const isFunction = ts.isFunctionLike(node);
    if (!isFunction)
        return false;
    return (node as ts.FunctionLikeDeclaration).body !== undefined;
}

// An arrow function takes its name from the variable or property that holds it.
function addFunctionSpans(sourceFile: ts.SourceFile, spans: FunctionSpan[], node: ts.Node): void {
    const isWithBody = isFunctionWithBody(node);
    if (isWithBody) {
        const nameNode = node.name ?? (node.parent as ts.NamedDeclaration).name;
        const firstLine = readLineOfPosition(sourceFile, node.getStart(sourceFile));
        const lastLine = readLineOfPosition(sourceFile, node.end);
        spans.push({ name: nameNode?.getText(sourceFile), firstLine, lastLine });
    }
    ts.forEachChild(node, addFunctionSpans.bind(null, sourceFile, spans));
}

function listFunctionSpans(source: string): FunctionSpan[] {
    const sourceFile = ts.createSourceFile("checked.ts", source, ts.ScriptTarget.Latest, true);
    const spans: FunctionSpan[] = [];
    addFunctionSpans(sourceFile, spans, sourceFile);
    return spans;
}

function readContext(path: string, pathIndex: number, realFilePath: string): FileContext {
    const source = readFileSync(realFilePath, "utf8");
    const isTypeScript = realFilePath.endsWith(".ts");
    const spans = isTypeScript ? listFunctionSpans(source) : [];
    return { path, pathIndex, lines: source.split(/\r\n|\r|\n/), spans };
}

function readScanMessages(realFilePath: string): EslintMessage[] {
    return computeDebt(realFilePath, false)!.eslintMessages!;
}

function listParsingErrors(messages: EslintMessage[]): EslintMessage[] {
    const parsingErrors: EslintMessage[] = [];
    for (const message of messages) {
        const isParsingError = message.message.startsWith("Parsing error:");
        if (isParsingError)
            parsingErrors.push(message);
    }
    return parsingErrors;
}

// The same steps as the full scan: reflow, eslint --fix, reflow again for the long lines.
function applyFixesAndListLongLines(realFilePath: string): number[] {
    applyReflowToFile(realFilePath, true);
    computeDebt(realFilePath, true);
    return listOverCapLines({ path: realFilePath, runs: applyReflowToFile(realFilePath, true) }).lines;
}

// eslint reads no JSON: the stale entries come from the same lister as in the full scan.
function listStaleTwinItems(path: string, pathIndex: number, realFilePath: string): CheckItem[] {
    const messages: EslintMessage[] = [];
    for (const { message } of listStaleTwinEntries([realFilePath]))
        messages.push({ line: 1, column: 1, message });
    return buildItems(readContext(path, pathIndex, realFilePath), messages, []);
}

export function listTypeScriptCheckItems(path: string, pathIndex: number): CheckItem[] {
    const realFilePath = realpathSync(path);
    const isExceptionList = realFilePath.endsWith("/.claude_hooks/debt-ratchet/twinExceptions.json");
    if (isExceptionList)
        return listStaleTwinItems(path, pathIndex, realFilePath);
    const parsingErrors = listParsingErrors(readScanMessages(realFilePath));
    const isUnparsed = parsingErrors.length > 0;
    if (isUnparsed)
        return listUnparsedItems(path, pathIndex, parsingErrors);
    const longLines = applyFixesAndListLongLines(realFilePath);
    const repoRoot = readRepoRoot(dirname(realFilePath), new Map());
    const messages = [...readScanMessages(realFilePath), ...listSameNameMessages(realFilePath, repoRoot)];
    return buildItems(readContext(path, pathIndex, realFilePath), messages, longLines);
}
