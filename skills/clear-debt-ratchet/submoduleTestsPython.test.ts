import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { listProjectPythonTests } from "./projectPythonTests.ts";
import { createRepoWithPythonSubmodules, formatRunnerCommand } from "./pythonTestCommandsTestHelpers.ts";
import { listLapTestFields } from "./submoduleTests.ts";
import { executeShellLine } from "./submoduleTestsTestHelpers.ts";

test("test_a_changed_python_submodule_gets_a_command_in_its_own_folder", () => {
    const repo = createRepoWithPythonSubmodules({});
    const commands = listProjectPythonTests(repo, ["lib/test_lib.py"], []).pythonTestCommands;
    assert.ok(commands.join("\n").includes(formatRunnerCommand(`${repo}/lib`, "python3", ".")));
    listLapTestFields("fix", repo);
});

test("test_an_unchanged_python_submodule_gets_no_command", () => {
    const repo = createRepoWithPythonSubmodules({});
    assert.deepEqual(listProjectPythonTests(repo, ["still/test_still.py"], []).pythonTestCommands, []);
});

test("test_a_submodule_with_no_test_is_still_listed", () => {
    const repo = createRepoWithPythonSubmodules({});
    assert.deepEqual(listProjectPythonTests(repo, ["lib/new.py"], ["lib"]).submodulesWithoutTestCommand, ["lib"]);
});

test("test_a_python_submodule_command_uses_a_private_tmux_server", () => {
    const repo = createRepoWithPythonSubmodules({});
    const commands = listProjectPythonTests(repo, ["lib/test_lib.py"], []).pythonTestCommands;
    const runnerCommand = formatRunnerCommand(`${repo}/lib`, "python3", ".");
    const testLines: string[] = [];
    for (const command of commands) {
        const isTestLine = command.endsWith(runnerCommand);
        if (isTestLine)
            testLines.push(command);
    }
    assert.match(String(testLines[0]),/^env -u TMUX -u TMUX_PANE -C (\/tmp\/debt-tmux-\S+) TMUX_TMPDIR=\1 env -C /);
    listLapTestFields("fix", repo);
});

test("test_the_python_submodule_lines_run_in_a_shell", { timeout: 120000 }, () => {
    const repo = createRepoWithPythonSubmodules({});
    // the test inside the submodule fails without the private tmux folder
    writeFileSync(`${repo}/lib/test_lib.py`, "import os\ndef test_tmux_folder():\n    assert os.environ['TMUX_TMPDIR'].startswith('/tmp/debt-tmux-')\n");
    for (const command of listProjectPythonTests(repo, ["lib/test_lib.py"], []).pythonTestCommands)
        assert.equal(executeShellLine(command, "/"), 0, command);
});

test("test_a_python_submodule_with_no_environment_uses_the_venv_of_the_root", () => {
    const repo = createRepoWithPythonSubmodules({});
    mkdirSync(`${repo}/.venv/bin`, { recursive: true });
    writeFileSync(`${repo}/.venv/bin/python`, "");
    const commands = listProjectPythonTests(repo, ["lib/test_lib.py"], []).pythonTestCommands;
    assert.ok(commands.join("\n").includes(formatRunnerCommand(`${repo}/lib`, `"${repo}/.venv/bin/python"`, ".")));
    listLapTestFields("fix", repo);
});

test("test_a_python_submodule_with_a_lock_file_keeps_its_own_python", () => {
    const repo = createRepoWithPythonSubmodules({});
    mkdirSync(`${repo}/.venv/bin`, { recursive: true });
    writeFileSync(`${repo}/.venv/bin/python`, "");
    writeFileSync(`${repo}/lib/uv.lock`, "");
    const commands = listProjectPythonTests(repo, ["lib/test_lib.py"], []).pythonTestCommands;
    assert.ok(commands.join("\n").includes(formatRunnerCommand(`${repo}/lib`, "uv run python", ".")));
    listLapTestFields("fix", repo);
});
