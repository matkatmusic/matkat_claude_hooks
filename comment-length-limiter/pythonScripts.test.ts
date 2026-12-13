#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { countPythonMessages } from "../debt-ratchet/debtPython.ts";
import { assertPythonTestsPass } from "./pythonScriptsTestHelpers.ts";

test("test_python_files_of_the_comment_folder_have_no_debt", () => {
    // for each .py file of the folder, countPythonMessages
    const messages: string[] = [];
    for (const entry of readdirSync(import.meta.dirname, { withFileTypes: true })) {
        const isPythonFile = entry.name.endsWith(".py");
        if (!isPythonFile)
            continue;
        for (const found of countPythonMessages(resolve(import.meta.dirname, entry.name), import.meta.dirname).eslintMessages)
            messages.push(`${entry.name}:${found.line} ${found.message}`);
    }
    // expect count 0, test files included
    assert.deepEqual(messages, []);
});

test("test_python_comment_script_tests_pass", () => {
    assertPythonTestsPass(import.meta.dirname);
});

test("test_python_runner_tests_pass", () => {
    assertPythonTestsPass(resolve(import.meta.dirname, "../shared"));
});
