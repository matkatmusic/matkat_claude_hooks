#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { realpathSync } from "node:fs";
import { createRepoWithPythonSubmodules } from "./pythonTestCommandsTestHelpers.ts";
import { findPythonRunner, findPythonTestCommands, PythonRunner } from "./pythonTestCommands.ts";
// import { listPytestMissingLines, readPythonRunners, writePythonRunners } from "./pythonRunners.ts";
import { readPythonRunners, writePythonRunners } from "./pythonRunners.ts";
import { addVirtualEnvironment, createFakeToolFolder, createRepo, writeProjectFile } from "./pythonRunnersTestHelpers.ts";

test("test_a_project_with_pytest_installed_keeps_pytest", () => {
    const repo = createRepo({ "pytest.ini": "[pytest]\n", "test_a.py": "" });
    addVirtualEnvironment(repo, true);
    assert.equal(findPythonRunner(repo, ["test_a.py"], "python3"), PythonRunner.Pytest);
});

test("test_a_named_pytest_that_is_not_installed_is_missing", () => {
    const repo = createRepo({ "pytest.ini": "[pytest]\n", "test_a.py": "" });
    addVirtualEnvironment(repo, false);
    assert.equal(findPythonRunner(repo, ["test_a.py"], "python3"), PythonRunner.PytestMissing);
});

test("test_a_missing_pytest_runs_the_plain_runner", () => {
    const repo = createRepo({ "conftest.py": "", "test_a.py": "" });
    addVirtualEnvironment(repo, false);
    const commands = findPythonTestCommands(repo, ["conftest.py", "test_a.py"]);
    assert.ok(commands[0].includes("runPythonTests.py"), commands[0]);
});

test("test_a_project_with_no_test_file_gets_the_plain_runner", () => {
    const repo = createRepo({ "a.py": "" });
    assert.equal(findPythonRunner(repo, ["a.py"], "python3"), PythonRunner.Plain);
});

test("test_a_uv_project_is_checked_with_the_uv_interpreter", () => {
    const repo = createRepo({ "uv.lock": "", "pytest.ini": "[pytest]\n" });
    const oldPath = process.env.PATH;
    process.env.PATH = `${createFakeToolFolder("uv")}:${oldPath}`;
    const runner = findPythonRunner(repo, [], "python3");
    process.env.PATH = oldPath;
    assert.equal(runner, PythonRunner.Pytest);
});

test("test_a_poetry_project_is_checked_with_the_poetry_interpreter", () => {
    const repo = createRepo({ "poetry.lock": "", "pytest.ini": "[pytest]\n" });
    const oldPath = process.env.PATH;
    process.env.PATH = `${createFakeToolFolder("poetry")}:${oldPath}`;
    const runner = findPythonRunner(repo, [], "python3");
    process.env.PATH = oldPath;
    assert.equal(runner, PythonRunner.Pytest);
});

test("test_a_pytest_import_that_a_helper_adds_does_not_change_the_stored_runner", () => {
    const repo = createRepo({ "test_a.py": "" });
    addVirtualEnvironment(repo, true);
    writePythonRunners(repo, ["test_a.py"]);
    writeProjectFile(repo, "test_a.py", "import pytest\n");
    assert.equal(readPythonRunners(repo, ["test_a.py"])[repo], PythonRunner.Plain);
});

test("test_a_submodule_with_its_own_environment_has_its_own_runner", () => {
    const repo = realpathSync(createRepoWithPythonSubmodules({}));
    writeProjectFile(repo, "lib/pytest.ini", "[pytest]\n");
    addVirtualEnvironment(repo, false);
    addVirtualEnvironment(`${repo}/lib`, true);
    const runners = readPythonRunners(repo, ["lib/test_lib.py"]);
    assert.deepEqual([runners[repo], runners[`${repo}/lib`]], [PythonRunner.Plain, PythonRunner.Pytest]);
});

// The run start names a missing pytest in missingTools now.
// test("test_a_missing_pytest_gives_one_left_for_you_line", () => {
//     const lines = listPytestMissingLines({ "/r": PythonRunner.PytestMissing, "/r/lib": PythonRunner.Plain });
//     assert.equal(lines.length, 1);
//     assert.ok(lines[0].startsWith("left for you:"), lines[0]);
// });
