import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
// import { findPythonTestCommands } from "./pythonTestCommands.ts";
// import { createPythonProject, formatRunnerCommand } from "./pythonTestCommandsTestHelpers.ts";
// import { executeShellLine } from "./submoduleTestsTestHelpers.ts";
// import { addPythonTestFacts, findPythonTestCommands } from "./pythonTestCommands.ts";
import { addPythonTestFacts } from "./projectPythonTests.ts";
import { findPythonTestCommands } from "./pythonTestCommands.ts";
import { createLapReport, createPythonProject, createRepoWithPythonSubmodules, formatRunnerCommand } from "./pythonTestCommandsTestHelpers.ts";
// import { mergeLapReport } from "./startLap.ts";
import { mergeLapReport } from "./checkCodeChange.ts";
import { listLapTestFields, listSubmoduleTests } from "./submoduleTests.ts";
import { createRepoWithChangedSubmodule, createSubmoduleSource, executeShellLine, formatPackageText } from "./submoduleTestsTestHelpers.ts";

test("test_addPythonTestFacts_adds_commands_to_a_done_lap", () => {
    // report with action done, temp repo with a test file
    const repo = createSubmoduleSource({ "test_a.py": "" });
    const report = createLapReport("done");
    addPythonTestFacts(report, repo, ["test_a.py"]);
    // assert the test step lines hold the command
    assert.ok((report.testStepLines as string[]).includes(formatRunnerCommand(repo, "python3", ".")));
});

test("test_addPythonTestFacts_adds_commands_to_a_stop_lap", () => {
    const repo = createSubmoduleSource({ "test_a.py": "" });
    const report = createLapReport("stop");
    addPythonTestFacts(report, repo, ["test_a.py"]);
    assert.ok((report.testStepLines as string[]).includes(formatRunnerCommand(repo, "python3", ".")));
});

test("test_addPythonTestFacts_leaves_a_fix_lap_unchanged", () => {
    // report with action fix
    const report = createLapReport("fix");
    addPythonTestFacts(report, createSubmoduleSource({ "test_a.py": "" }), ["test_a.py"]);
    // assert no new line and no new key
    assert.deepEqual(report, createLapReport("fix"));
});

test("test_addPythonTestFacts_leaves_a_lap_with_no_python_path_unchanged", () => {
    // const leftForYou: string[] = [];
    const report = createLapReport("done");
    addPythonTestFacts(report, createSubmoduleSource({}), []);
    // assert.deepEqual([report, leftForYou], [createLapReport("done"), []]);
    assert.deepEqual(report, createLapReport("done"));
});

// test("test_addPythonTestFacts_says_left_for_you_with_no_test_file", () => {
//     const leftForYou: string[] = [];
//     const report = createLapReport("done");
//     addPythonTestFacts(report, leftForYou, createSubmoduleSource({ "a.py": "" }), ["a.py"]);
//     assert.deepEqual([report.testStepLines, leftForYou.length], [[], 1]);
//     assert.ok(leftForYou[0].startsWith("left for you:"));
// });
test("test_addPythonTestFacts_does_not_name_a_submodule_with_a_python_command", () => {
    const repo = createRepoWithPythonSubmodules({});
    const report = { ...createLapReport("done"), submodulesWithoutTestCommand: ["lib", "web"] };
    addPythonTestFacts(report, repo, ["lib/test_lib.py"]);
    assert.deepEqual(report.submodulesWithoutTestCommand, ["web"]);
    listLapTestFields("fix", repo);
});

test("test_addPythonTestFacts_changes_the_submodule_header", () => {
    // the header of a changed submodule forbids other commands in its folder
    const repo = createRepoWithChangedSubmodule(formatPackageText("bun test"));
    const submoduleHeader = listSubmoduleTests(repo).testStepLines[0];
    const report = { ...createLapReport("done"), testStepLines: [submoduleHeader] };
    writeFileSync(`${repo}/test_a.py`, "");
    addPythonTestFacts(report, repo, ["test_a.py"]);
    assert.ok(!(report.testStepLines as string[]).includes(submoduleHeader));
    listLapTestFields("fix", repo);
});

test("test_mergeLapReport_puts_python_commands_before_submodule_lines", () => {
    // a changed submodule with a test script, and a Python test in the root
    const repo = createRepoWithChangedSubmodule(formatPackageText("bun test"));
    writeFileSync(`${repo}/test_a.py`, "");
    const lines = mergeLapReport({ action: "done" }, repo, ["test_a.py"]).testStepLines as string[];
    const text = lines.join("\n");
    const commandPosition = text.indexOf(formatRunnerCommand(repo, "python3", "."));
    const isCommandPresent = commandPosition >= 0;
    assert.ok(isCommandPresent, text);
    // assert the Python command comes before the first submodule test command
    assert.ok(commandPosition < text.indexOf(" run test"), text);
    listLapTestFields("fix", repo);
});

test("test_findPythonTestCommands_is_empty_with_no_test_file", () => {
    // temp folder with one source file
    const repo = createPythonProject({ "a.py": "", "a_test.py": "" });
    // assert []
    assert.deepEqual(findPythonTestCommands(repo, ["a.py", "a_test.py"]), []);
});

// Moved to pythonPytestCommands.test.ts, with a fake environment that has pytest.
// test("test_findPythonTestCommands_picks_pytest_for_a_pytest_project", () => {
//     // temp folder with pytest.ini and one test file
//     const repo = createPythonProject({ "pytest.ini": "[pytest]\n", "test_a.py": "" });
//     // assert the pytest command: the command holds repoRoot
//     assert.deepEqual(findPythonTestCommands(repo, ["test_a.py"]), [`env -C "${repo}" python3 -m pytest`]);
// });
// test("test_findPythonTestCommands_picks_pytest_for_a_conftest_file", () => {
//     // a path with the basename conftest.py
//     const repo = createPythonProject({ "tests/conftest.py": "", "test_a.py": "" });
//     const commands = findPythonTestCommands(repo, ["tests/conftest.py", "test_a.py"]);
//     assert.deepEqual(commands, [`env -C "${repo}" python3 -m pytest`]);
// });
// test("test_findPythonTestCommands_picks_pytest_for_a_test_file_that_imports_pytest", () => {
//     // a test file with a line that imports pytest
//     const repo = createPythonProject({ "test_a.py": "import os\nfrom pytest import raises\n" });
//     assert.deepEqual(findPythonTestCommands(repo, ["test_a.py"]), [`env -C "${repo}" python3 -m pytest`]);
// });

test("test_findPythonTestCommands_picks_the_runner_for_a_settings_file_without_pytest", () => {
    // a settings file that does not contain "pytest" is no sign
    const repo = createPythonProject({ "pyproject.toml": "[project]\n", "test_a.py": "" });
    assert.deepEqual(findPythonTestCommands(repo, ["test_a.py"]), [formatRunnerCommand(repo, "python3", ".")]);
});

test("test_findPythonTestCommands_picks_the_runner_for_each_test_folder", () => {
    // temp folder with test files in the root and in tests/, no pytest sign
    const repo = createPythonProject({ "test_a.py": "", "tests/test_b.py": "", "tests/test_c.py": "" });
    const commands = findPythonTestCommands(repo, ["tests/test_b.py", "tests/test_c.py", `${repo}/test_a.py`]);
    // assert two commands that hold runPythonTests.py and end with "." and "tests"
    assert.deepEqual(commands, [formatRunnerCommand(repo, "python3", "."), formatRunnerCommand(repo, "python3", "tests")]);
});

test("test_the_runner_command_runs_a_plain_test_from_another_folder", () => {
    // the test file imports a module of the repo root
    const repo = createPythonProject({ "one.py": "ONE = 1\n", "tests/test_a.py": "from one import ONE\ndef test_one():\n    assert ONE == 1\n" });
    const [command] = findPythonTestCommands(repo, ["one.py", "tests/test_a.py"]);
    assert.equal(executeShellLine(command, "/"), 0, command);
});

test("test_findPythonTestCommands_uses_uv_for_a_uv_project", () => {
    // temp folder with uv.lock and one test file
    const repo = createPythonProject({ "uv.lock": "", ".venv/bin/python": "", "test_a.py": "" });
    // assert the command holds repoRoot and `uv run python`
    assert.deepEqual(findPythonTestCommands(repo, ["test_a.py"]), [formatRunnerCommand(repo, "uv run python", ".")]);
});

test("test_findPythonTestCommands_uses_the_venv_python_before_poetry", () => {
    const repo = createPythonProject({ ".venv/bin/python": "", "poetry.lock": "", "test_a.py": "" });
    assert.deepEqual(findPythonTestCommands(repo, ["test_a.py"]), [formatRunnerCommand(repo, ".venv/bin/python", ".")]);
});

test("test_findPythonTestCommands_uses_poetry_for_a_poetry_project", () => {
    const repo = createPythonProject({ "poetry.lock": "", "test_a.py": "" });
    assert.deepEqual(findPythonTestCommands(repo, ["test_a.py"]), [formatRunnerCommand(repo, "poetry run python", ".")]);
});
