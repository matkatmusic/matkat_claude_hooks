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

function main(): void {
    test("removes a block comment that is mostly code", assertRemovesBlockOfCommentedOutCode);
    test("keeps a block comment that is mostly prose", assertKeepsBlockOfMostlyProse);
}

if (import.meta.main) {
    main();
}
