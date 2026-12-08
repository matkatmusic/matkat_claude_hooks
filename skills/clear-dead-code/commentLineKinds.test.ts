#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { clearDeadCode } from "./clearDeadCodeInText.ts";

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

function main(): void {
    test("keeps triple slash, block comments, directives, and prose", assertKeepsEverythingElse);
    test("removes mermaid code comments and keeps notes and directives", assertRemovesMermaidCommentsOnly);
    test("keeps percent lines when the file is not mermaid", assertKeepsPercentLinesInNonMermaidFiles);
}

if (import.meta.main) {
    main();
}
