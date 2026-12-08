#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { clearDeadCode } from "./clearDeadCodeInText.ts";

function assertRemovesCodeAndKeepsProse() {
    const source = [
        "const a = 1;",
        "// This explains the next part.",
        "// const b = 2;",
        "// const c = 3;",
        "// return b + c;",
        "const d = 4;",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, "const a = 1;\n// This explains the next part.\nconst d = 4;");
    assert.equal(result.removed, 3);
}

function assertRemovesWholeCommentedCall() {
    const source = [
        "// doThing(first,",
        "//   someArg,",
        "// );",
        "keep();",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, "keep();");
    assert.equal(result.removed, 3);
}

function assertKeepsEverythingElse() {
    const source = [
        "/// keep me",
        "/* const x = 1; */",
        "/**",
        " * const y = 2;",
        " */",
        "// eslint-disable-next-line",
        "// This is only a plain sentence about the code.",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, source);
    assert.equal(result.removed, 0);
}

function assertRemovesMermaidCommentsOnly() {
    const source = [
        "%% A --> B",
        "%% nodeA[Label]",
        "%% section notes about layer two",
        "%%{init: {\"theme\": \"dark\"}}%%",
        "flowchart TD",
    ].join("\n");
    const result = clearDeadCode(source, true);
    assert.equal(
        result.text,
        "%% section notes about layer two\n%%{init: {\"theme\": \"dark\"}}%%\nflowchart TD",
    );
    assert.equal(result.removed, 2);
}

function assertKeepsPercentLinesInNonMermaidFiles() {
    const source = "%% A --> B\nconst a = 1;";
    const result = clearDeadCode(source, false);
    assert.equal(result.text, source);
    assert.equal(result.removed, 0);
}

function assertRemovesBlankCommentLinesBetweenCode() {
    const source = [
        "// a();",
        "//",
        "// b();",
        "//",
        "// c();",
        "keep();",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, "keep();");
    assert.equal(result.removed, 5);
}

function assertRemovesBlockOfCommentedOutCode() {
    const source = [
        "/*",
        "const a = 1;",
        "const b = 2;",
        "return a + b;",
        "*/",
        "keep();",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, "keep();");
    assert.equal(result.removed, 5);
}

function assertKeepsBlockOfMostlyProse() {
    const source = [
        "/*",
        "This explains why the next part exists.",
        "It was written after a long talk with the team.",
        "Please read it before you change anything here.",
        "const a = 1;",
        "*/",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, source);
    assert.equal(result.removed, 0);
}

function assertRemovesCommentedOutNameList() {
    const source = [
        "const list = [",
        "  a,",
        "  // first, second, third,",
        "  b,",
        "];",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, "const list = [\n  a,\n  b,\n];");
    assert.equal(result.removed, 1);
}

function main(): void {
    test("removes code lines and keeps the prose line above", assertRemovesCodeAndKeepsProse);
    test("removes a commented-out call with a middle argument line", assertRemovesWholeCommentedCall);
    test("keeps triple slash, block comments, directives, and prose", assertKeepsEverythingElse);
    test("removes mermaid code comments and keeps notes and directives", assertRemovesMermaidCommentsOnly);
    test("keeps percent lines when the file is not mermaid", assertKeepsPercentLinesInNonMermaidFiles);
    test("removes blank comment lines between commented-out code", assertRemovesBlankCommentLinesBetweenCode);
    test("removes a block comment that is mostly code", assertRemovesBlockOfCommentedOutCode);
    test("keeps a block comment that is mostly prose", assertKeepsBlockOfMostlyProse);
    test("removes a commented-out list of names", assertRemovesCommentedOutNameList);
}

if (import.meta.main) {
    main();
}
