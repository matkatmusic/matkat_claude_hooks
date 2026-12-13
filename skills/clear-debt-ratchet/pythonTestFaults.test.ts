#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executePythonChecks } from "./pythonChecks.ts";
import { listPythonTestFaults } from "./pythonTestFaults.ts";
import { addVirtualEnvironment, createRepo } from "./pythonRunnersTestHelpers.ts";

test("test_a_test_file_with_a_missing_module_is_a_fault", () => {
    const repo = createRepo({ "test_a.py": "import pytest\n" });
    addVirtualEnvironment(repo, false);
    const faults = listPythonTestFaults(repo, ["test_a.py"]);
    assert.deepEqual([faults.length, faults[0].code, faults[0].filePath], [1, "testImport", `${repo}/test_a.py`]);
    // the baseline key has no file, so the message holds it
    assert.ok(faults[0].message.startsWith("test_a.py: "), faults[0].message);
});

test("test_a_test_helper_file_with_a_missing_module_is_a_fault", () => {
    const repo = createRepo({ "aTestHelpers.py": "# test-helpers\nimport pytest\n" });
    addVirtualEnvironment(repo, false);
    assert.equal(listPythonTestFaults(repo, ["aTestHelpers.py"]).length, 1);
});

test("test_a_source_file_with_a_missing_module_is_no_fault", () => {
    const repo = createRepo({ "a.py": "import noSuchModule\n" });
    assert.deepEqual(listPythonTestFaults(repo, ["a.py"]), []);
});

test("test_an_import_of_a_project_file_in_another_folder_is_no_fault", () => {
    const repo = createRepo({ "src/parseLog.py": "", "test_a.py": "import parseLog\n" });
    assert.deepEqual(listPythonTestFaults(repo, ["src/parseLog.py", "test_a.py"]), []);
});

test("test_a_fixture_parameter_is_a_fault_with_the_plain_runner", () => {
    const repo = createRepo({ "test_a.py": "def test_a(tmp_path):\n    pass\n" });
    const faults = listPythonTestFaults(repo, ["test_a.py"]);
    assert.deepEqual([faults.length, faults[0].code], [1, "testParameter"]);
});

test("test_a_fixture_parameter_is_no_fault_with_pytest", () => {
    const repo = createRepo({ "pytest.ini": "[pytest]\n", "test_a.py": "def test_a(tmp_path):\n    pass\n" });
    addVirtualEnvironment(repo, true);
    assert.deepEqual(listPythonTestFaults(repo, ["test_a.py"]), []);
});

test("test_executePythonChecks_reports_a_test_file_with_a_missing_module", async () => {
    const repo = createRepo({ "test_a.py": "import noSuchModule\n" });
    const errors = await executePythonChecks(repo, ["test_a.py"], false);
    assert.deepEqual([errors.length, errors[0].code], [1, "testImport"]);
});
