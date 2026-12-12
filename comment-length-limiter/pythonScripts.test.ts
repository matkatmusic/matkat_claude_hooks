#!/usr/bin/env bun
import { test } from "node:test";
import { resolve } from "node:path";
import { assertPythonTestsPass } from "./pythonScriptsTestHelpers.ts";

test("test_python_comment_script_tests_pass", () => {
    assertPythonTestsPass(import.meta.dirname);
});

test("test_python_runner_tests_pass", () => {
    assertPythonTestsPass(resolve(import.meta.dirname, "../shared"));
});
