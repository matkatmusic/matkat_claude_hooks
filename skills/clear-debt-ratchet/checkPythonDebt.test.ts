// The debt check that a fix helper runs on its .py files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { executePythonCheck } from "./checkPythonDebtTestHelpers.ts";
import { createFolder } from "./formatDebtCheckTestHelpers.ts";

test("test_checkPythonDebt_exits_1_for_a_file_with_debt", () => {
    // temp git repo with a function named totals
    const folder = createFolder({ "sample.py": "def getOne():\n    return 1\n\n\ndef totals():\n    return 2\n" });
    // spawn the script
    const result = executePythonCheck(`${folder}/sample.py`);
    // assert status 1 and the line number in the output
    assert.equal(result.status, 1, result.stderr);
    assert.ok(result.stdout.includes(`${folder}/sample.py:5:`), result.stdout);
});

test("test_checkPythonDebt_exits_0_for_a_clean_file", () => {
    // clean file
    const folder = createFolder({ "sample.py": "def getOne():\n    return 1\n" });
    // assert status 0
    const result = executePythonCheck(`${folder}/sample.py`);
    assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("test_checkPythonDebt_exits_2_for_a_missing_path", () => {
    // a path that does not exist
    const missingPath = `${createFolder({})}/missing.py`;
    const result = executePythonCheck(missingPath);
    // assert status 2
    assert.equal(result.status, 2, result.stderr);
    assert.ok(result.stdout.includes(missingPath), result.stdout);
});

test("test_checkPythonDebt_removes_an_unused_import_before_it_counts", () => {
    // a clean file plus one unused import
    const folder = createFolder({ "sample.py": "import os\n\n\ndef getOne():\n    return 1\n" });
    const result = executePythonCheck(`${folder}/sample.py`);
    // assert status 0 and no import line in the file
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.doesNotMatch(readFileSync(`${folder}/sample.py`, "utf8"), /import os/);
});

test("test_checkPythonDebt_exits_0_for_a_file_that_is_not_python", () => {
    // a TypeScript file
    const folder = createFolder({ "sample.ts": "export const one = 1;\n" });
    const result = executePythonCheck(`${folder}/sample.ts`);
    // assert the note and status 0
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes(`no Python check for ${folder}/sample.ts`), result.stdout);
});
