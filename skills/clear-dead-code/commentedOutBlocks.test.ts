#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { clearDeadCode } from "./clearDeadCodeInText.ts";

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

function assertRemovesBlockWhoseStartLineHasText() {
    // Scenario: the start line is `/* some sentence.` and the body is code: the whole block goes.
    const source = [
        "/* some sentence.",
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

function assertKeepsJsDocBlockWithCodeLines() {
    // Scenario: a `/**` JSDoc block stays, even when its lines look like code.
    const source = [
        "/** Adds two numbers.",
        "const a = 1;",
        "const b = 2;",
        "*/",
        "keep();",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, source);
    assert.equal(result.removed, 0);
}

function assertKeepsOneLineBlockCommentAndLinesBelow() {
    // Scenario: `/* const a = 1; */` starts and ends on one line: the scan must not run on to a later `*/`.
    const source = [
        "/* const a = 1; */",
        "const b = 2;",
        "const c = 3;",
        "*/",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, source);
    assert.equal(result.removed, 0);
}

function assertKeepsBlockWithTextStartLineAndMostlyProse() {
    // Scenario: the start line has text, but the body is mostly prose: the block stays.
    const source = [
        "/* Read this first.",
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

function assertKeepsTextStartLineInsideTemplateString() {
    // Scenario: a `/* text` line inside a template string is string content, not a block start.
    const source = [
        "const sample = `",
        "/* some sentence.",
        "const a = 1;",
        "const b = 2;",
        "*/",
        "`;",
    ].join("\n");
    const result = clearDeadCode(source, false, "sample.ts");
    assert.equal(result.text, source);
    assert.equal(result.removed, 0);
}

function main(): void {
    test("removes a block comment that is mostly code", assertRemovesBlockOfCommentedOutCode);
    test("keeps a block comment that is mostly prose", assertKeepsBlockOfMostlyProse);
    test("removes a block whose start line has text", assertRemovesBlockWhoseStartLineHasText);
    test("keeps a JSDoc block with code lines", assertKeepsJsDocBlockWithCodeLines);
    test("keeps a one-line block comment and the lines below", assertKeepsOneLineBlockCommentAndLinesBelow);
    test("keeps a text-start block that is mostly prose", assertKeepsBlockWithTextStartLineAndMostlyProse);
    test("keeps a text-start line inside a template string", assertKeepsTextStartLineInsideTemplateString);
}

if (import.meta.main) {
    main();
}
