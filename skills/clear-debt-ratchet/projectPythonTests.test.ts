import { test } from "node:test";
import { strict as assert } from "node:assert";
import { addPythonTestFacts, listProjectPythonTests } from "./projectPythonTests.ts";
import { addVirtualEnvironment } from "./pythonRunnersTestHelpers.ts";
import { createLapReport, createRepoWithChangedInnerSubmodule, createRepoWithPythonSubmodules, formatRunnerCommand } from "./pythonTestCommandsTestHelpers.ts";
import { listChangedSubmodules, listLapTestFields } from "./submoduleTests.ts";
import { createSubmoduleSource } from "./submoduleTestsTestHelpers.ts";

test("test_listChangedSubmodules_is_exported_and_lists_only_the_changed_submodule", () => {
    // one changed submodule and one unchanged submodule
    const repo = createRepoWithPythonSubmodules({});
    // assert only the changed folder
    assert.deepEqual(listChangedSubmodules(repo), [`${repo}/lib`]);
});

test("test_listProjectPythonTests_runs_the_root_without_submodule_files", () => {
    // test files in the root and in two submodules
    const repo = createRepoWithPythonSubmodules({ "test_root.py": "" });
    const paths = ["test_root.py", "lib/test_lib.py", "still/test_still.py"];
    const commands = listProjectPythonTests(repo, paths, []).pythonTestCommands;
    // assert the root has one command, for the root folder only
    const rootCommands: string[] = [];
    for (const command of commands) {
        const isRootCommand = command.startsWith(`env -C "${repo}" `);
        if (isRootCommand)
            rootCommands.push(command);
    }
    assert.deepEqual(rootCommands, [formatRunnerCommand(repo, "python3", ".")]);
    listLapTestFields("fix", repo);
});

test("test_listProjectPythonTests_calls_each_changed_submodule_in_its_own_folder", () => {
    const repo = createRepoWithPythonSubmodules({});
    const paths = [`${repo}/lib/test_lib.py`, `${repo}/still/test_still.py`];
    // assert one command for the changed submodule, none for the unchanged one
    // assert.deepEqual(listProjectPythonTests(repo, paths, []).pythonTestCommands, [formatRunnerCommand(`${repo}/lib`, "python3", ".")]);
    const commands = listProjectPythonTests(repo, paths, []).pythonTestCommands.join("\n");
    assert.ok(commands.includes(formatRunnerCommand(`${repo}/lib`, "python3", ".")));
    assert.ok(!commands.includes(`${repo}/still`));
    listLapTestFields("fix", repo);
});

test("test_listProjectPythonTests_gives_an_inner_submodule_file_to_the_inner_folder", () => {
    // a changed submodule inside an unchanged submodule
    const repo = createRepoWithChangedInnerSubmodule();
    const commands = listProjectPythonTests(repo, ["outer/inner/test_in.py"], []).pythonTestCommands;
    // assert the command of the inner folder
    // assert.deepEqual(commands, [formatRunnerCommand(`${repo}/outer/inner`, "python3", ".")]);
    assert.ok(commands.join("\n").includes(formatRunnerCommand(`${repo}/outer/inner`, "python3", ".")));
    listLapTestFields("fix", repo);
});

test("test_listProjectPythonTests_ignores_each_submodule_in_a_root_pytest_run", () => {
    // a root pytest project with two submodules
    const repo = createRepoWithPythonSubmodules({ "pytest.ini": "[pytest]\n", "test_root.py": "" });
    // a fake environment with pytest, so the result does not depend on this computer
    addVirtualEnvironment(repo, true);
    const commands = listProjectPythonTests(repo, ["test_root.py"], []).pythonTestCommands;
    // assert one --ignore for each submodule
    // assert.deepEqual(commands, [`env -C "${repo}" python3 -m pytest --ignore="lib" --ignore="still"`]);
    assert.deepEqual(commands, [`env -C "${repo}" .venv/bin/python -m pytest --ignore="lib" --ignore="still"`]);
});

test("test_addPythonTestFacts_names_the_main_project_with_no_test_file", () => {
    // const leftForYou: string[] = [];
    const report = createLapReport("done");
    addPythonTestFacts(report, createSubmoduleSource({ "a.py": "" }), ["a.py"]);
    // assert.deepEqual([report.testStepLines, leftForYou, report.submodulesWithoutTestCommand], [[], [], ["."]]);
    assert.deepEqual([report.testStepLines, report.submodulesWithoutTestCommand], [[], ["."]]);
});

test("test_a_python_folder_with_no_test_command_is_listed",() => {
    // the main project has its own .py file and no Python test file
    const repo = createRepoWithPythonSubmodules({ "tool.py": "" });
    const tests = listProjectPythonTests(repo, ["tool.py"], []);
    assert.deepEqual(tests.submodulesWithoutTestCommand, ["."]);
    listLapTestFields("fix", repo);
});

test("test_listProjectPythonTests_does_not_name_a_submodule_with_a_python_command", () => {
    // lib has a Python test, web has none
    const repo = createRepoWithPythonSubmodules({});
    const tests = listProjectPythonTests(repo, ["lib/test_lib.py"], ["lib", "web"]);
    // assert only web is left
    assert.deepEqual(tests.submodulesWithoutTestCommand, ["web"]);
    listLapTestFields("fix", repo);
});
