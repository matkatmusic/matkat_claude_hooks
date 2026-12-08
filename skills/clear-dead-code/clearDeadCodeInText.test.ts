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
    test("removes blank comment lines between commented-out code", assertRemovesBlankCommentLinesBetweenCode);
    test("removes a commented-out list of names", assertRemovesCommentedOutNameList);
}

if (import.meta.main) {
    main();
}
