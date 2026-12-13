#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { computeDebt } from "./debtCompute.ts";
import { copyCheckerFiles, createPythonRepo } from "./debtComputePythonTestHelpers.ts";

test("test_computes_the_debt_of_a_python_file", () => {
    // temp git repo with tool.py that holds a bad name, no test file
    const folder = createPythonRepo({ "tool.py": "def pieces():\n    return 1\n" });
    const debt = computeDebt(join(folder, "tool.py"))!;
    // expect current 2, missingTest true and the bad name
    assert.deepEqual([debt.current, debt.missingTest, debt.misnamedFunctionNames], [2, true, ["pieces"]]);
});

test("test_compute_debt_removes_an_unused_import_and_does_not_count_it", () => {
    // a.py with one unused import, and test_a.py
    const folder = createPythonRepo({ "a.py": "import os\n\n\ndef getOne():\n    return 1\n", "test_a.py": "" });
    const debt = computeDebt(join(folder, "a.py"))!;
    // expect no debt and a rewrite
    assert.deepEqual([debt.current, debt.reformatted], [0, true]);
});

test("test_compute_debt_rewrites_a_python_file", () => {
    // a.py with a 2-space indent
    const folder = createPythonRepo({ "a.py": "def getOne():\n  return 1\n" });
    const debt = computeDebt(join(folder, "a.py"))!;
    // expect a rewrite to a 4-space indent
    assert.equal(debt.reformatted, true);
    assert.equal(readFileSync(join(folder, "a.py"), "utf8"), "def getOne():\n    return 1\n");
});

test("test_compute_debt_counts_python_messages", () => {
    // a.py with one bad name, and test_a.py
    const folder = createPythonRepo({ "a.py": "def pieces():\n    return 1\n", "test_a.py": "" });
    const debt = computeDebt(join(folder, "a.py"))!;
    // expect one debt with that name
    assert.deepEqual([debt.current, debt.misnamedFunctionNames], [1, ["pieces"]]);
});

test("test_compute_debt_adds_one_for_a_python_file_without_test", () => {
    // only a clean a.py
    const folder = createPythonRepo({ "a.py": "def getOne():\n    return 1\n" });
    const debt = computeDebt(join(folder, "a.py"))!;
    // expect one debt for the missing test
    assert.deepEqual([debt.current, debt.missingTest], [1, true]);
});

test("test_checker_code_has_no_python_debt", () => {
    // copy every .py file of this folder and ruff.toml into a temp git repo
    const copiedPaths = copyCheckerFiles(createPythonRepo({}));
    const faults: string[] = [];
    for (const filePath of copiedPaths) {
        const debt = computeDebt(filePath)!;
        const faultCount = debt.current + Number(debt.reformatted);
        if (faultCount > 0)
            faults.push(`${filePath} ${debt.current} ${debt.reformatted} ${JSON.stringify(debt.eslintMessages)}`);
    }
    // expect no debt and no rewrite
    assert.deepEqual(faults, []);
});
