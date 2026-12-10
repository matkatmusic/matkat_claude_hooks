// The comment join never changes string text and never leaves a file that no longer parses.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyReflowToFile } from "./reflowComments.ts";
import { applyReflowToSource } from "./reflowSource.ts";

function getCssRule(): string {
    return "    .phone-side-path:has(+ .phone-side-badges) > :nth-last-child(2) .phone-note { margin-bottom: 0; }";
}

function getProseBlock(): string[] {
    return ["  /*", "    a note that wraps", "    over two lines", "  */"];
}

function getWrappedRun(): string[] {
    return ["// a note that wraps", "// over two lines"];
}

function getJoinedRun(): string {
    return "// a note that wraps over two lines";
}

function getBlockCloseSources(): Record<string, string[]> {
    const cssRule = getCssRule();
    return {
        "the reported template string": ["export const style = `", "  .a { color: red; }", "  /*", `${cssRule} */\`;`],
        "text after a block close": ["/*", "  a note that wraps", "  over two lines */ const x = 1;"],
        "text after a one-line block": ["/* note */ const x = 1;"],
        "text after an HTML block": ["<!-- note", "  more --> <p>text</p>"],
    };
}

function getTemplateStringSources(): Record<string, string[]> {
    return {
        "a block comment inside a template string": ["const a = `", ...getProseBlock(), "`;"],
        "a // run inside a template string that holds only a comment": ["const a = `", ...getWrappedRun(), "`;"],
        "an HTML comment inside a template string": ["const a = `", "<!-- a note that wraps", "  over two lines -->", "`;"],
        "a template string after a ${ } part with its own string and comment": ["const a = `${ f(\"x\" /* y */) }", ...getWrappedRun(), "`;"],
        "a nested template string": ["const a = `${ `", ...getWrappedRun(), "` }`;"],
        "a template string with an escaped backtick": ["const a = `\\`", ...getWrappedRun(), "`;"],
    };
}

function getLineContinuationSources(): Record<string, string[]> {
    return {
        "a single-quote string with a line continuation": ["const a = 'x \\", "// a note that wraps \\", "// over two lines';"],
        "a double-quote string with a line continuation": ["const a = \"x \\", "// a note that wraps \\", "// over two lines\";"],
    };
}

function getUnchangedSources(): Record<string, string[]> {
    return { ...getBlockCloseSources(), ...getTemplateStringSources(), ...getLineContinuationSources() };
}

function assertSourceKeepsExactText(lines: string[]): void {
    // join the source one time
    const source = lines.join("\n");
    const result = applyReflowToSource(source, "a.ts");
    // the text is the same and nothing is reported
    assert.deepEqual(result, { text: source, runs: [] });
}

function registerUnchangedSourceTests(): void {
    for (const [name, lines] of Object.entries(getUnchangedSources())) {
        test(`test_${name} keeps its exact text`, assertSourceKeepsExactText.bind(null, lines));
    }
}

describe("sources that keep their exact text", registerUnchangedSourceTests);

function getCodeBeforeAComment(): Record<string, string> {
    return {
        "a template string that ends on the same line": "const a = `\nx\n`; // end",
        "a URL with // in a string": "const a = \"http://x\";",
        "a regex literal that holds /*": "const a = /\\/*/;",
        "a ${ } part with a comment on its own line": "const a = `${\n1}`;",
    };
}

function assertCommentAfterCodeIsJoined(code: string): void {
    // join a source whose last two lines are a wrapped comment
    const { text } = applyReflowToSource([code, ...getWrappedRun()].join("\n"), "a.ts");
    // only the comment changes
    assert.equal(text, `${code}\n${getJoinedRun()}`);
}

function registerCodeBeforeACommentTests(): void {
    for (const [name, code] of Object.entries(getCodeBeforeAComment())) {
        test(`test_a real comment after ${name} is still joined`, assertCommentAfterCodeIsJoined.bind(null, code));
    }
}

describe("code before a comment", registerCodeBeforeACommentTests);

function assertCommentInsideTemplatePartIsJoined(): void {
    // a wrapped comment between ${ and } is a real comment
    const { text } = applyReflowToSource(["const a = `${", ...getWrappedRun(), "1}`;"].join("\n"), "a.ts");
    assert.equal(text, ["const a = `${", getJoinedRun(), "1}`;"].join("\n"));
}

test("test_a comment inside a ${ } part is joined", assertCommentInsideTemplatePartIsJoined);

function assertFileOnDiskKeepsTemplateStringText(): void {
    // write the reported shape, then join it two times like the debt report does
    const path = join(mkdtempSync(join(tmpdir(), "reflow-")), "style.ts");
    const source = ["export const style = `", ...getProseBlock(), "`;"].join("\n");
    writeFileSync(path, source);
    applyReflowToFile(path);
    applyReflowToFile(path);
    assert.equal(readFileSync(path, "utf8"), source);
}

test("test_the file on disk keeps the template string text", assertFileOnDiskKeepsTemplateStringText);

function assertSlashLineInJsxTextKeepsExactText(): void {
    const source = ["const a = <p>", ...getWrappedRun(), "</p>;"].join("\n");
    assert.deepEqual(applyReflowToSource(source, "a.tsx"), { text: source, runs: [] });
}

test("test_a // line in JSX text keeps its exact text", assertSlashLineInJsxTextKeepsExactText);
