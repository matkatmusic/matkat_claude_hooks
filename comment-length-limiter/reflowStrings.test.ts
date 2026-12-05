// The comment join never changes string text and never leaves a file that no longer parses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyReflowToFile, applyReflowToSource, assertJoinKeepsParse } from "./reflowComments.ts";

const CSS_RULE = "    .phone-side-path:has(+ .phone-side-badges) > :nth-last-child(2) .phone-note { margin-bottom: 0; }";
const PROSE_BLOCK = ["  /*", "    a note that wraps", "    over two lines", "  */"];
const WRAPPED_RUN = ["// a note that wraps", "// over two lines"];
const JOINED_RUN = "// a note that wraps over two lines";

const UNCHANGED_SOURCES: Record<string, string[]> = {
    "the reported template string": ["export const style = `", "  .a { color: red; }", "  /*", `${CSS_RULE} */\`;`],
    "text after a block close": ["/*", "  a note that wraps", "  over two lines */ const x = 1;"],
    "text after a one-line block": ["/* note */ const x = 1;"],
    "text after an HTML block": ["<!-- note", "  more --> <p>text</p>"],
    "a block comment inside a template string": ["const a = `", ...PROSE_BLOCK, "`;"],
    "a // run inside a template string that holds only a comment": ["const a = `", ...WRAPPED_RUN, "`;"],
    "an HTML comment inside a template string": ["const a = `", "<!-- a note that wraps", "  over two lines -->", "`;"],
    "a template string after a ${ } part with its own string and comment": ["const a = `${ f(\"x\" /* y */) }", ...WRAPPED_RUN, "`;"],
    "a nested template string": ["const a = `${ `", ...WRAPPED_RUN, "` }`;"],
    "a template string with an escaped backtick": ["const a = `\\`", ...WRAPPED_RUN, "`;"],
    "a single-quote string with a line continuation": ["const a = 'x \\", "// a note that wraps \\", "// over two lines';"],
    "a double-quote string with a line continuation": ["const a = \"x \\", "// a note that wraps \\", "// over two lines\";"],
};

for (const [name, lines] of Object.entries(UNCHANGED_SOURCES)) {
    test(`test_${name} keeps its exact text`, () => {
        // join the source one time
        const source = lines.join("\n");
        const result = applyReflowToSource(source, "a.ts");
        // the text is the same and nothing is reported
        assert.deepEqual(result, { text: source, runs: [] });
    });
}

const CODE_BEFORE_A_COMMENT: Record<string, string> = {
    "a template string that ends on the same line": "const a = `\nx\n`; // end",
    "a URL with // in a string": "const a = \"http://x\";",
    "a regex literal that holds /*": "const a = /\\/*/;",
    "a ${ } part with a comment on its own line": "const a = `${\n1}`;",
};

for (const [name, code] of Object.entries(CODE_BEFORE_A_COMMENT)) {
    test(`test_a real comment after ${name} is still joined`, () => {
        // join a source whose last two lines are a wrapped comment
        const { text } = applyReflowToSource([code, ...WRAPPED_RUN].join("\n"), "a.ts");
        // only the comment changes
        assert.equal(text, `${code}\n${JOINED_RUN}`);
    });
}

test("test_a comment inside a ${ } part is joined", () => {
    // a wrapped comment between ${ and } is a real comment
    const { text } = applyReflowToSource(["const a = `${", ...WRAPPED_RUN, "1}`;"].join("\n"), "a.ts");
    assert.equal(text, ["const a = `${", JOINED_RUN, "1}`;"].join("\n"));
});

test("test_HTML text with a backtick does not stop the join", () => {
    // an HTML file is not read as a script
    const { text } = applyReflowToSource("<p>`</p>\n<!-- a note\n  more -->", "a.html");
    assert.equal(text, "<p>`</p>\n<!--\n  a note more\n-->");
});

test("test_a CSS comment is still joined", () => {
    const { text } = applyReflowToSource("/* a note\n  more */", "a.css");
    assert.equal(text, "/*\n  a note more\n*/");
});

test("test_the file on disk keeps the template string text", () => {
    // write the reported shape, then join it two times like the debt report does
    const path = join(mkdtempSync(join(tmpdir(), "reflow-")), "style.ts");
    const source = ["export const style = `", ...PROSE_BLOCK, "`;"].join("\n");
    writeFileSync(path, source);
    applyReflowToFile(path);
    applyReflowToFile(path);
    assert.equal(readFileSync(path, "utf8"), source);
});

const GOOD = "export const style = `\n  /*\n    a */`;";
const BROKEN = "export const style = `\n  /*\n    a */`;\n  */\n  */`";

test("test_a join that breaks the parse throws with the file path", () => {
    assert.throws(() => assertJoinKeepsParse("/x/style.ts", GOOD, BROKEN), /\/x\/style\.ts/);
});

test("test_a file that did not parse before the join does not throw", () => {
    assertJoinKeepsParse("/x/style.ts", BROKEN, BROKEN);
});

test("test_a JavaScript join that breaks the parse throws", () => {
    assert.throws(() => assertJoinKeepsParse("/x/style.js", GOOD, BROKEN), /style\.js/);
});

test("test_a join that keeps the parse does not throw", () => {
    assertJoinKeepsParse("/x/style.js", "const a = 1;", "const a = 1;");
});

test("test_a declaration file is checked without a crash", () => {
    assertJoinKeepsParse("/x/globals.d.ts", "declare const a: number;", "declare const a: number;");
});

test("test_a TSX join that breaks the parse throws", () => {
    assert.throws(() => assertJoinKeepsParse("/x/view.tsx", "const a = <p>x</p>;", "const a = <p>x;"), /view\.tsx/);
});

test("test_a // line in JSX text keeps its exact text", () => {
    const source = ["const a = <p>", ...WRAPPED_RUN, "</p>;"].join("\n");
    assert.deepEqual(applyReflowToSource(source, "a.tsx"), { text: source, runs: [] });
});

test("test_a CSS file is not parsed as a script", () => {
    assertJoinKeepsParse("/x/a.css", "const a = 1;", ".a {");
});
