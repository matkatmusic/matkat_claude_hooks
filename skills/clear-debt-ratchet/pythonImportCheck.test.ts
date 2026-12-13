#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isPytestImportable, listPythonFaults, PythonFaultKind } from "./pythonImportCheck.ts";
import { addVirtualEnvironment, createRepo } from "./pythonRunnersTestHelpers.ts";

test("test_isPytestImportable_is_true_for_an_interpreter_with_pytest", () => {
    const repo = createRepo({});
    addVirtualEnvironment(repo, true);
    assert.equal(isPytestImportable(".venv/bin/python", repo), true);
});

test("test_isPytestImportable_is_false_for_an_interpreter_without_pytest", () => {
    const repo = createRepo({});
    addVirtualEnvironment(repo, false);
    assert.equal(isPytestImportable(".venv/bin/python", repo), false);
});

test("test_listPythonFaults_names_the_file_of_a_fault", () => {
    const repo = createRepo({});
    const file = { path: `${repo}/test_a.py`, source: "import noSuchModule\n", checksParameters: false };
    assert.deepEqual(listPythonFaults("python3", repo, [file], []), [{ path: file.path, line: 1, kind: PythonFaultKind.Import, name: "noSuchModule" }]);
});

test("test_listPythonFaults_throws_when_the_interpreter_fails", () => {
    const repo = createRepo({});
    function listWithFailingInterpreter(): void {
        listPythonFaults("false", repo, [], []);
    }
    assert.throws(listWithFailingInterpreter);
});
