#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getPythonCommentPattern, isNewPythonRunStart, isPythonBodyCode, isPythonRunProse, listPythonCommentLines } from "./pythonCommentText.ts";

test("test_commented_out_python_is_code", () => {
    const bodies = ["x = 1", "total += price", "print(total)", "if total > 0:", "else:", "return total", "import os", "from a.b import c", "@property", "]", "\"requests\","];
    for (const body of bodies)
        assert.equal(isPythonBodyCode(body), true, body);
});

test("test_prose_is_not_code", () => {
    const bodies = ["The total is the sum of all orders.", "Note: this is slow", "TODO: fix the parser", "self-contained", "import the data first, then check"];
    for (const body of bodies)
        assert.equal(isPythonBodyCode(body), false, body);
});

test("test_a_commented_out_yield_of_a_sum_is_code", () => {
    assert.equal(isPythonBodyCode("yield total + tax"), true);
});

test("test_a_commented_out_call_with_a_trailing_comment_is_code", () => {
    assert.equal(isPythonBodyCode("send(total)  # later"), true);
});

test("test_a_python_directive_starts_a_new_run", () => {
    const bodies = ["noqa", "type: ignore", "-*- coding: utf-8 -*-", "!/usr/bin/env python3", "/// script", "test-helpers", "-----", "ponytail: short"];
    for (const body of bodies)
        assert.equal(isNewPythonRunStart(body), true, body);
    assert.equal(isNewPythonRunStart("The total."), false);
});

test("test_a_run_with_one_code_line_is_not_prose", () => {
    assert.equal(isPythonRunProse(["The total.", "The sum.", "x = 1"]), false);
    assert.equal(isPythonRunProse(["The total.", "The sum."]), true);
    assert.equal(isPythonRunProse(["noqa", "The sum."]), false);
    assert.equal(isPythonRunProse([]), false);
});

test("test_a_double_hash_comment_is_not_a_python_comment_line", () => {
    assert.equal(getPythonCommentPattern().test("## x = 1"), false);
    assert.equal(getPythonCommentPattern().test("    # x = 1"), true);
});

test("test_lists_the_full_line_comments_of_a_python_source", () => {
    assert.deepEqual(listPythonCommentLines("x = 1\n# one\n").commentLineIndexes, [1]);
});

test("test_a_source_that_does_not_parse_throws_the_python_error", () => {
    function listBrokenSource(): void {
        listPythonCommentLines("def get(:\n");
    }
    assert.throws(listBrokenSource, /SyntaxError/);
});
