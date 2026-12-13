#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writePythonSample } from "./debtPythonFixTestHelpers.ts";
import { listExportedNames } from "./debtRatchetReport.ts";

test("test_top_level_python_function_is_listed_as_exported", () => {
    // a.py holds 'def plate_main():'.
    const sample = writePythonSample("a.py", "def plate_main():\n    return 1\n");
    // listExportedNames(a.py, ["plate_main"]) equals ["plate_main"].
    assert.deepEqual(listExportedNames(sample.filePath, ["plate_main"]), ["plate_main"]);
});

test("test_python_method_is_not_listed_as_exported", () => {
    // a.py holds a class with an indented 'def bad(self):'.
    const sample = writePythonSample("a.py", "class Thing:\n    def bad(self):\n        return 1\n");
    // listExportedNames(a.py, ["bad"]) equals [].
    assert.deepEqual(listExportedNames(sample.filePath, ["bad"]), []);
});

test("test_async_top_level_python_function_is_listed_as_exported", () => {
    // a.py holds 'async def bad():'.
    const sample = writePythonSample("a.py", "async def bad():\n    return 1\n");
    // the name is listed.
    assert.deepEqual(listExportedNames(sample.filePath, ["bad"]), ["bad"]);
});

test("test_the_start_of_a_longer_python_name_is_not_listed", () => {
    // a.py holds 'def badName():'.
    const sample = writePythonSample("a.py", "def badName():\n    return 1\n");
    // the shorter name "bad" is not listed.
    assert.deepEqual(listExportedNames(sample.filePath, ["bad"]), []);
});
