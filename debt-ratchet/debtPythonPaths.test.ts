#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isPythonFile } from "./debtPython.ts";

test("test_python_file_is_recognized", () => {
    // a path that ends with .py
    assert.equal(isPythonFile("/r/a.py"), true);
});

test("test_compiled_python_file_is_not_a_python_file", () => {
    // a path that ends with .pyc
    assert.equal(isPythonFile("/r/a.pyc"), false);
});
