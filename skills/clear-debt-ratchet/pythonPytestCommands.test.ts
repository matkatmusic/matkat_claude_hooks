#!/usr/bin/env bun
// The signs that make a project a pytest project. A fake environment holds pytest.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findPythonTestCommands } from "./pythonTestCommands.ts";
import { addVirtualEnvironment, createRepo } from "./pythonRunnersTestHelpers.ts";

test("test_findPythonTestCommands_picks_pytest_for_a_pytest_project", () => {
    const repo = createRepo({ "pytest.ini": "[pytest]\n", "test_a.py": "" });
    addVirtualEnvironment(repo, true);
    assert.deepEqual(findPythonTestCommands(repo, ["test_a.py"]), [`env -C "${repo}" .venv/bin/python -m pytest`]);
});

test("test_findPythonTestCommands_picks_pytest_for_a_conftest_file", () => {
    const repo = createRepo({ "tests/conftest.py": "", "test_a.py": "" });
    addVirtualEnvironment(repo, true);
    const commands = findPythonTestCommands(repo, ["tests/conftest.py", "test_a.py"]);
    assert.deepEqual(commands, [`env -C "${repo}" .venv/bin/python -m pytest`]);
});

test("test_findPythonTestCommands_picks_pytest_for_a_test_file_that_imports_pytest", () => {
    const repo = createRepo({ "test_a.py": "import os\nfrom pytest import raises\n" });
    addVirtualEnvironment(repo, true);
    assert.deepEqual(findPythonTestCommands(repo, ["test_a.py"]), [`env -C "${repo}" .venv/bin/python -m pytest`]);
});
