import ts from "typescript";
import { listNodes } from "../prune-tests/testSourceNodes.ts";
import { listCommentRanges } from "./commentRanges.ts";
import { type LiveTest, readLiveTest, readTitle, isTestWord, isTestCall } from "./testNames.ts";

export function listLiveTests(text: string): LiveTest[] {
    const source = ts.createSourceFile("file.ts", text, ts.ScriptTarget.Latest, true);
    const liveTests: LiveTest[] = [];
    for (const node of listNodes(source)) {
        const isCall = ts.isCallExpression(node);
        if (!isCall)
            continue;
        const liveTest = readLiveTest(node);
        if (liveTest !== undefined)
            liveTests.push(liveTest);
    }
    return liveTests;
}

// function countWrittenTitles(text: string): Map<string, number> {
//     const counts = new Map<string, number>();
//     for (const match of text.matchAll(/\b(?:test|it)\(\s*(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g))
//         counts.set(match[2], (counts.get(match[2]) ?? 0) + 1);
//     return counts;
// }
//
// // A title that the text writes more often than it runs is in a comment. This covers both comment forms.
// export function listCommentedTitles(text: string, liveTests: LiveTest[]): string[] {
//     const counts = countWrittenTitles(text);
//     for (const liveTest of liveTests) {
//         const count = counts.get(liveTest.title);
//         if (count !== undefined)
//             counts.set(liveTest.title, count - 1);
//     }
//     const commentedTitles: string[] = [];
//     for (const [title, count] of counts) {
//         if (count > 0)
//             commentedTitles.push(title);
//     }
//     return commentedTitles;
// }

// The comment texts with no comment marks, so a call over two comment lines stays one call.
function readCommentText(text: string): string {
    const comments: string[] = [];
    for (const [start, end] of listCommentRanges("file.ts", text))
        comments.push(text.slice(start, end).replace(/^\/\/|^\/\*|\*\/$/g, ""));
    return comments.join("\n");
}

// Reads comments only: test text inside a string is data.
export function listCommentedTitles(text: string): string[] {
    const titles = new Set<string>();
    for (const match of readCommentText(text).matchAll(/\b(?:test|it)\(\s*(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g))
        titles.add(match[2]);
    return [...titles];
}

function isOffForm(call: ts.CallExpression): boolean {
    const callee = call.expression;
    const isMember = ts.isPropertyAccessExpression(callee);
    if (!isMember)
        return false;
    const hasTestName = isTestWord(callee.expression.getText());
    const isOffName = ["skip", "only", "todo"].includes(callee.name.text);
    return hasTestName && isOffName;
}

// A plain test call that an off option or an off describe block turns off.
function isSwitchedOffTest(call: ts.CallExpression): boolean {
    const isTest = isTestCall(call);
    if (!isTest)
        return false;
    return readLiveTest(call) === undefined;
}

// The titles of tests that do not run: skip, only, todo, or switched off.
export function listOffTitles(text: string): string[] {
    const source = ts.createSourceFile("file.ts", text, ts.ScriptTarget.Latest, true);
    const offTitles: string[] = [];
    for (const node of listNodes(source)) {
        const isCall = ts.isCallExpression(node);
        if (!isCall)
            continue;
        const isSwitchedOff = isSwitchedOffTest(node);
        const isOff = isOffForm(node);
        const isListed = isSwitchedOff || isOff;
        if (isListed)
            offTitles.push(readTitle(node.arguments[0]));
    }
    return offTitles;
}

export function countOffTests(text: string): number {
    return listOffTitles(text).length;
}
