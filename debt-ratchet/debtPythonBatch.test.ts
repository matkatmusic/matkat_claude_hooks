#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { computeDebtForFiles } from "./debtComputeBatchPart2.ts";
import { createPythonRepo } from "./debtComputePythonTestHelpers.ts";

test("test_batch_gives_python_file_the_python_debt", () => {
    // a.py with one badly named function, and test_a.py
    const folder = createPythonRepo({ "a.py": "def pieces():\n    return 1\n", "test_a.py": "" });
    const [debt] = computeDebtForFiles([join(folder, "a.py")]);
    assert.equal(debt?.current, 1);
});

test("test_batch_with_only_python_files_leaves_typescript_files_alone", () => {
    // b.ts has a layout that eslint --fix would change
    const source = "export function getSize(): number {\n  return 1;\n}\n";
    const folder = createPythonRepo({ "a.py": "def getOne():\n    return 1\n", "b.ts": source });
    computeDebtForFiles([join(folder, "a.py")]);
    assert.equal(readFileSync(join(folder, "b.ts"), "utf8"), source);
});

test("test_computeDebtForFiles_changes_no_python_file_when_shouldFix_is_false", () => {
    // a.py has a layout that ruff would change
    const source = "def getOne():\n  return 1\n";
    const folder = createPythonRepo({ "a.py": source });
    computeDebtForFiles([join(folder, "a.py")], false);
    // expect the same file bytes
    assert.equal(readFileSync(join(folder, "a.py"), "utf8"), source);
});

test("test_batch_keeps_the_order_of_mixed_files", () => {
    const folder = createPythonRepo({ "a.py": "def getOne():\n    return 1\n", "b.ts": "", "c.ts": "" });
    const filePaths = [join(folder, "b.ts"), join(folder, "a.py"), join(folder, "c.ts")];
    const debts = computeDebtForFiles(filePaths);
    assert.deepEqual([debts[0]?.file, debts[1]?.file, debts[2]?.file], filePaths);
});
