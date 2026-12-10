import { test } from "node:test";
import assert from "node:assert/strict";
import { applyReflowToSource } from "./reflowSource.ts";
import { assertJoinKeepsParse } from "./reflowStrings.ts";

function assertHtmlBacktickDoesNotStopJoin(): void {
    // an HTML file is not read as a script
    const { text } = applyReflowToSource("<p>`</p>\n<!-- a note\n  more -->", "a.html");
    assert.equal(text, "<p>`</p>\n<!--\n  a note more\n-->");
}

test("test_HTML text with a backtick does not stop the join", assertHtmlBacktickDoesNotStopJoin);

function assertCssCommentIsJoined(): void {
    const { text } = applyReflowToSource("/* a note\n  more */", "a.css");
    assert.equal(text, "/*\n  a note more\n*/");
}

test("test_a CSS comment is still joined", assertCssCommentIsJoined);

function getGoodSource(): string {
    return "export const style = `\n  /*\n    a */`;";
}

function getBrokenSource(): string {
    return "export const style = `\n  /*\n    a */`;\n  */\n  */`";
}

function assertBrokenJoinThrowsWithFilePath(): void {
    assert.throws(assertJoinKeepsParse.bind(null, "/x/style.ts", getGoodSource(), getBrokenSource()), /\/x\/style\.ts/);
}

test("test_a join that breaks the parse throws with the file path", assertBrokenJoinThrowsWithFilePath);

function assertUnparsedFileDoesNotThrow(): void {
    const brokenSource = getBrokenSource();
    assertJoinKeepsParse("/x/style.ts", brokenSource, brokenSource);
}

test("test_a file that did not parse before the join does not throw", assertUnparsedFileDoesNotThrow);

function assertBrokenJavaScriptJoinThrows(): void {
    assert.throws(assertJoinKeepsParse.bind(null, "/x/style.js", getGoodSource(), getBrokenSource()), /style\.js/);
}

test("test_a JavaScript join that breaks the parse throws", assertBrokenJavaScriptJoinThrows);

function assertKeptParseDoesNotThrow(): void {
    assertJoinKeepsParse("/x/style.js", "const a = 1;", "const a = 1;");
}

test("test_a join that keeps the parse does not throw", assertKeptParseDoesNotThrow);

function assertDeclarationFileIsCheckedWithoutCrash(): void {
    assertJoinKeepsParse("/x/globals.d.ts", "declare const a: number;", "declare const a: number;");
}

test("test_a declaration file is checked without a crash", assertDeclarationFileIsCheckedWithoutCrash);

function assertBrokenTsxJoinThrows(): void {
    assert.throws(assertJoinKeepsParse.bind(null, "/x/view.tsx", "const a = <p>x</p>;", "const a = <p>x;"), /view\.tsx/);
}

test("test_a TSX join that breaks the parse throws", assertBrokenTsxJoinThrows);

function assertCssFileIsNotParsedAsScript(): void {
    assertJoinKeepsParse("/x/a.css", "const a = 1;", ".a {");
}

test("test_a CSS file is not parsed as a script", assertCssFileIsNotParsedAsScript);
