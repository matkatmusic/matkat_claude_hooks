#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { measureLedgerFiles } from "./debtRatchetLedger.ts";
import { createPythonRepo } from "./debtComputePythonTestHelpers.ts";

test("test_saved_python_test_file_is_not_measured_again", () => {
    // A temp git repo has test_a.py.
    const folder = createPythonRepo({ "test_a.py": "" });
    // measureLedgerFiles([], { [test_a.py]: 0 }) equals {}.
    assert.deepEqual(measureLedgerFiles([], { [join(folder, "test_a.py")]: 0 }), {});
});

test("test_saved_python_source_file_is_measured_again", () => {
    // A temp git repo has a clean a.py with no test file.
    const folder = createPythonRepo({ "a.py": "def getOne():\n    return 1\n" });
    const sourcePath = join(folder, "a.py");
    // measureLedgerFiles([], { [a.py]: 5 }) equals { [a.py]: 1 }.
    assert.deepEqual(measureLedgerFiles([], { [sourcePath]: 5 }), { [sourcePath]: 1 });
});
