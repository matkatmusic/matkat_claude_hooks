#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { countPythonMessages, listUnparsedPythonPaths } from "./debtPython.ts";
import { writePythonSample } from "./debtPythonFixTestHelpers.ts";

test("test_python_count_adds_checker_and_ruff_messages", () => {
    // file with one unused import and one function named pieces
    const sample = writePythonSample("sample.py", "import os\n\n\ndef pieces():\n    return 1\n");
    // expect count 2: countPythonMessages does not fix
    const result = countPythonMessages(sample.filePath, sample.folder);
    assert.equal(result.count, 2);
});

test("test_python_count_obeys_a_bare_noqa", () => {
    // file with def pieces(): # noqa
    const sample = writePythonSample("sample.py", "def pieces():  # noqa\n    return 1\n");
    // expect count 0
    assert.equal(countPythonMessages(sample.filePath, sample.folder).count, 0);
});

test("test_lists_only_the_python_files_that_do_not_parse", () => {
    // a good file, a file with def getBroken( and a file that is not UTF-8
    const good = writePythonSample("good.py", "x = 1\n");
    const broken = writePythonSample("broken.py", "def getBroken(\n");
    const binaryPath = join(broken.folder, "binary.py");
    writeFileSync(binaryPath, Buffer.from([0xff, 0xfe, 0x41, 0x0a]));
    // expect the second and third paths
    const unparsed = listUnparsedPythonPaths([good.filePath, broken.filePath, binaryPath]);
    assert.deepEqual(unparsed.sort(), [binaryPath, broken.filePath].sort());
});

test("test_no_paths_give_no_unparsed_paths", () => {
    // expect an empty list
    assert.deepEqual(listUnparsedPythonPaths([]), []);
});

test("test_python_count_lists_the_misnamed_function", () => {
    // file with def pieces()
    const sample = writePythonSample("sample.py", "def pieces():\n    return 1\n");
    // expect misnamedFunctionNames ["pieces"]
    assert.deepEqual(countPythonMessages(sample.filePath, sample.folder).misnamedFunctionNames, ["pieces"]);
});

test("test_python_count_of_a_syntax_error_is_the_ruff_messages", () => {
    // file with def getBroken(
    const sample = writePythonSample("sample.py", "def getBroken(\n");
    // expect count above 0 and every message to start with invalid-syntax
    const result = countPythonMessages(sample.filePath, sample.folder);
    assert.ok(result.count > 0);
    for (const message of result.eslintMessages)
        assert.match(message.message, /^invalid-syntax /);
});
