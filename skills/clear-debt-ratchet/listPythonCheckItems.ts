// Lists every debt message of one Python file, as the full scan counts them.
import { readFileSync, realpathSync } from "node:fs";
import { dirname } from "node:path";
import { listOverCapLines } from "../../comment-length-limiter/reflowReport.ts";
import { applyReflowToFile } from "../../comment-length-limiter/reflowComments.ts";
import { readWordLimit } from "../../comment-length-limiter/commentText.ts";
import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import { applyRuffFix, countPythonMessages, listUnparsedPythonPaths } from "../../debt-ratchet/debtPython.ts";
import { getRuleOfMessage, RuleGroup, type CheckItem, type Rule } from "./checkBatch.ts";
import { executePythonScript } from "./executePythonScript.ts";
import { listSameNameMessages } from "./listSameNameMessages.ts";
import { readRepoRoot } from "./repoFiles.ts";

// name is undefined for a function that nothing names
export interface FunctionSpan { name: string | undefined; firstLine: number; lastLine: number }
export interface FileContext { path: string; pathIndex: number; lines: string[]; spans: FunctionSpan[] }

// The innermost function that holds the line.
function findSpan(spans: FunctionSpan[], line: number): FunctionSpan | undefined {
    let innermost: FunctionSpan | undefined = undefined;
    for (const span of spans) {
        const isInside = line >= span.firstLine && line <= span.lastLine;
        if (!isInside)
            continue;
        const isDeeper = innermost === undefined || span.firstLine > innermost.firstLine;
        if (isDeeper)
            innermost = span;
    }
    return innermost;
}

function buildItem(context: FileContext, line: number, rule: Rule): CheckItem {
    const span = findSpan(context.spans, line);
    const functionKey = span === undefined ? undefined : `${context.pathIndex}:${span.firstLine}`;
    const holder = span?.name ?? context.lines[line - 1].trim().slice(0, 60);
    // the comment text stays out of the output
    const place = rule.group === RuleGroup.LongComment ? `line ${line}` : `line ${line} ${holder}${rule.note}`;
    return { path: context.path, pathIndex: context.pathIndex, line, group: rule.group, rule: rule.rule, place, functionKey };
}

export function buildItems(context: FileContext, messages: EslintMessage[], longLines: number[]): CheckItem[] {
    const items: CheckItem[] = [];
    for (const message of messages)
        items.push(buildItem(context, message.line, getRuleOfMessage(message.message)));
    const longRule: Rule = { group: RuleGroup.LongComment, rule: `Rewrite each of these comment lines to under ${readWordLimit()} words, on one line.`, note: "" };
    for (const line of longLines)
        items.push(buildItem(context, line, longRule));
    return items;
}

// A file that does not parse gives only its syntax errors.
export function listUnparsedItems(path: string, pathIndex: number, messages: EslintMessage[]): CheckItem[] {
    const rule = "This file does not parse. Repair the syntax first.";
    const items: CheckItem[] = [];
    for (const message of messages)
        items.push({ path, pathIndex, line: message.line, group: RuleGroup.Unparsed, rule, place: `line ${message.line}: ${message.message}`, functionKey: undefined });
    return items;
}

function readContext(path: string, pathIndex: number, realFilePath: string): FileContext {
    const source = readFileSync(realFilePath, "utf8");
    const spans = executePythonScript<FunctionSpan[]>(`${import.meta.dirname}/listPythonFunctionSpans.py`, { source });
    return { path, pathIndex, lines: source.split(/\r\n|\r|\n/), spans };
}

// The same steps as the full scan: reflow, ruff, reflow again for the long lines.
function applyFixesAndListLongLines(realFilePath: string, repoRoot: string): number[] {
    applyReflowToFile(realFilePath, true);
    applyRuffFix(realFilePath, repoRoot);
    return listOverCapLines({ path: realFilePath, runs: applyReflowToFile(realFilePath, true) }).lines;
}

export function listPythonCheckItems(path: string, pathIndex: number): CheckItem[] {
    const realFilePath = realpathSync(path);
    const repoRoot = readRepoRoot(dirname(realFilePath), new Map());
    const isUnparsed = listUnparsedPythonPaths([realFilePath]).length > 0;
    if (isUnparsed)
        return listUnparsedItems(path, pathIndex, countPythonMessages(realFilePath, repoRoot).eslintMessages);
    const longLines = applyFixesAndListLongLines(realFilePath, repoRoot);
    const messages = [...countPythonMessages(realFilePath, repoRoot).eslintMessages, ...listSameNameMessages(realFilePath, repoRoot)];
    return buildItems(readContext(path, pathIndex, realFilePath), messages, longLines);
}
