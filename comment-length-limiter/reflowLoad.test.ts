// The comment join loads typescript only for a script file with a comment candidate.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isTypescriptLoadedByJoin } from "./reflowLoadTestHelpers.ts";

test("test_a.css with a block comment does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.css", "/* a note\n  more */"), false);
});

test("test_a.html with an html comment does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.html", "<!-- a note\n  more -->"), false);
});

test("test_a.mmd with a mermaid comment does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.mmd", "%% a note"), false);
});

test("test_a.md with a slash comment does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.md", "// a note"), false);
});

test("test_a.ts with a url string does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.ts", "const a = \"http://x\";"), false);
});

test("test_a.tsx with no comment does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.tsx", "const a = 1;"), false);
});

test("test_a.js with no comment does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.js", "const a = 1;"), false);
});

test("test_a.jsx with no comment does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.jsx", "const a = 1;"), false);
});

test("test_a.mjs with no comment does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.mjs", "const a = 1;"), false);
});

test("test_a.cjs with no comment does not load typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.cjs", "const a = 1;"), false);
});

test("test_a script file with a comment candidate loads typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.ts", "// a note"), true);
});
