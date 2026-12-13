#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertPythonTestsPass } from "../comment-length-limiter/pythonScriptsTestHelpers.ts";
import { getSelfCheckMessages, listPythonFileNames } from "./checkPythonDebtTestHelpers.ts";

test("test_python_checker_tests_pass", () => {
    assertPythonTestsPass(import.meta.dirname);
});

test("test_checker_passes_its_own_rules", () => {
    // check every .py file that is not a test_ file
    const selfCheckMessages: string[] = [];
    for (const fileName of listPythonFileNames()) {
        const isTestFile = fileName.startsWith("test_");
        if (!isTestFile)
            selfCheckMessages.push(...getSelfCheckMessages(fileName, false));
    }
    // expect an empty message list
    assert.deepEqual(selfCheckMessages, []);
});

test("test_checker_tests_pass_the_rules", () => {
    // check every test_*.py file as a test file
    const selfCheckMessages: string[] = [];
    for (const fileName of listPythonFileNames()) {
        const isTestFile = fileName.startsWith("test_");
        if (isTestFile)
            selfCheckMessages.push(...getSelfCheckMessages(fileName, true));
    }
    // expect an empty message list
    assert.deepEqual(selfCheckMessages, []);
});

test("test_test_runner_passes_the_rules", () => {
    // check shared/runPythonTests.py as source and shared/test_runPythonTests.py as a test file
    const sourceMessages = getSelfCheckMessages("../shared/runPythonTests.py", false);
    const testMessages = getSelfCheckMessages("../shared/test_runPythonTests.py", true);
    // expect an empty message list
    assert.deepEqual([...sourceMessages, ...testMessages], []);
});
