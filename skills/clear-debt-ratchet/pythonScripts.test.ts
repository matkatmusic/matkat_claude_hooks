import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { countPythonMessages } from "../../debt-ratchet/debtPython.ts";
import { assertPythonTestsPass } from "../../comment-length-limiter/pythonScriptsTestHelpers.ts";

test("test_the_python_script_tests_pass", () => {
    assertPythonTestsPass(import.meta.dirname);
});

test("test_python_files_of_the_loop_folder_have_no_debt", () => {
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
