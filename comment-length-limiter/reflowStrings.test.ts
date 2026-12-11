// The comment join never changes string text and never leaves a file that no longer parses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyReflowToFile } from "./reflowComments.ts";
import { applyReflowToSource } from "./reflowSource.ts";
import {
    assertCommentAfterCodeIsJoined,
    assertSourceKeepsExactText,
    getJoinedRun,
    getProseBlock,
    getWrappedRun,
} from "./reflowStringsTestHelpers.ts";

test("test_the reported template string keeps its exact text", () => {
    const cssRule = "    .phone-side-path:has(+ .phone-side-badges) > :nth-last-child(2) .phone-note { margin-bottom: 0; }";
    assertSourceKeepsExactText(["export const style = `", "  .a { color: red; }", "  /*", `${cssRule} */\`;`]);
});

test("test_text after a block close keeps its exact text", () => {
    assertSourceKeepsExactText(["/*", "  a note that wraps", "  over two lines */ const x = 1;"]);
});

test("test_text after a one-line block keeps its exact text", () => {
    assertSourceKeepsExactText(["/* note */ const x = 1;"]);
});

test("test_text after an HTML block keeps its exact text", () => {
    assertSourceKeepsExactText(["<!-- note", "  more --> <p>text</p>"]);
});

test("test_a block comment inside a template string keeps its exact text", () => {
    assertSourceKeepsExactText(["const a = `", ...getProseBlock(), "`;"]);
});

test("test_a // run inside a template string that holds only a comment keeps its exact text", () => {
    assertSourceKeepsExactText(["const a = `", ...getWrappedRun(), "`;"]);
});

test("test_an HTML comment inside a template string keeps its exact text", () => {
    assertSourceKeepsExactText(["const a = `", "<!-- a note that wraps", "  over two lines -->", "`;"]);
});

test("test_a template string after a ${ } part with its own string and comment keeps its exact text", () => {
    assertSourceKeepsExactText(["const a = `${ f(\"x\" /* y */) }", ...getWrappedRun(), "`;"]);
});

test("test_a nested template string keeps its exact text", () => {
    assertSourceKeepsExactText(["const a = `${ `", ...getWrappedRun(), "` }`;"]);
});

test("test_a template string with an escaped backtick keeps its exact text", () => {
    assertSourceKeepsExactText(["const a = `\\`", ...getWrappedRun(), "`;"]);
});

test("test_a single-quote string with a line continuation keeps its exact text", () => {
    assertSourceKeepsExactText(["const a = 'x \\", "// a note that wraps \\", "// over two lines';"]);
});

test("test_a double-quote string with a line continuation keeps its exact text", () => {
    assertSourceKeepsExactText(["const a = \"x \\", "// a note that wraps \\", "// over two lines\";"]);
});

test("test_a real comment after a template string that ends on the same line is still joined", () => {
    assertCommentAfterCodeIsJoined("const a = `\nx\n`; // end");
});

test("test_a real comment after a URL with // in a string is still joined", () => {
    assertCommentAfterCodeIsJoined("const a = \"http://x\";");
});

test("test_a real comment after a regex literal that holds /* is still joined", () => {
    assertCommentAfterCodeIsJoined("const a = /\\/*/;");
});

test("test_a real comment after a ${ } part with a comment on its own line is still joined", () => {
    assertCommentAfterCodeIsJoined("const a = `${\n1}`;");
});

test("test_a comment inside a ${ } part is joined", () => {
    // a wrapped comment between ${ and } is a real comment
    const { text } = applyReflowToSource(["const a = `${", ...getWrappedRun(), "1}`;"].join("\n"), "a.ts");
    assert.equal(text, ["const a = `${", getJoinedRun(), "1}`;"].join("\n"));
});

test("test_the file on disk keeps the template string text", () => {
    // write the reported shape, then join it two times like the debt report does
    const path = join(mkdtempSync(join(tmpdir(), "reflow-")), "style.ts");
    const source = ["export const style = `", ...getProseBlock(), "`;"].join("\n");
    writeFileSync(path, source);
    applyReflowToFile(path);
    applyReflowToFile(path);
    assert.equal(readFileSync(path, "utf8"), source);
});

test("test_a // line in JSX text keeps its exact text", () => {
    const source = ["const a = <p>", ...getWrappedRun(), "</p>;"].join("\n");
    assert.deepEqual(applyReflowToSource(source, "a.tsx"), { text: source, runs: [] });
});
