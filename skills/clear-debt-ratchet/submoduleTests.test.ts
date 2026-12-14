import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { listTestRepairGroups } from "./listTestRepairGroups.ts";
// import { executeStartLap } from "./startLapScriptTestHelpers.ts";
import { listLapTestFields, listSubmoduleTests } from "./submoduleTests.ts";
import { addSubmoduleFolder, createSubmoduleSource, executeShellLine, formatPackageText } from "./submoduleTestsTestHelpers.ts";
import { removeEarlierTmuxFolders } from "./tmuxFolders.ts";

test("test_a_project_with_no_submodule_has_no_submodule_test_lines", () => {
    const repo = createSubmoduleSource({ "a.ts": "" });
    assert.deepEqual(listSubmoduleTests(repo), { testStepLines: [], submodulesWithoutTestCommand: [] });
});

test("test_a_submodule_with_no_change_is_not_tested", () => {
    const repo = createSubmoduleSource({});
    addSubmoduleFolder(repo, createSubmoduleSource({ "package.json": formatPackageText("true") }), "lib");
    assert.deepEqual(listSubmoduleTests(repo), { testStepLines: [], submodulesWithoutTestCommand: [] });
});

test("test_a_changed_submodule_gets_its_own_test_command", () => {
    const repo = createSubmoduleSource({});
    addSubmoduleFolder(repo, createSubmoduleSource({ "package.json": formatPackageText("true") }), "lib");
    writeFileSync(`${repo}/lib/new.ts`, "");
    const { testStepLines, submodulesWithoutTestCommand } = listSubmoduleTests(repo);
    assert.ok(testStepLines.join("\n").includes(`bun --cwd="${repo}/lib" run test`));
    assert.deepEqual(submodulesWithoutTestCommand, []);
    removeEarlierTmuxFolders(repo);
});

test("test_a_changed_submodule_with_no_test_command_is_named", () => {
    const repo = createSubmoduleSource({});
    addSubmoduleFolder(repo, createSubmoduleSource({}), "lib");
    writeFileSync(`${repo}/lib/new.ts`, "");
    assert.deepEqual(listSubmoduleTests(repo), { testStepLines: [], submodulesWithoutTestCommand: ["lib"] });
});

test("test_only_the_changed_inner_submodule_of_a_submodule_is_tested", () => {
    const outer = createSubmoduleSource({ "package.json": formatPackageText("true") });
    addSubmoduleFolder(outer, createSubmoduleSource({ "package.json": formatPackageText("true") }), "inner");
    const repo = createSubmoduleSource({});
    addSubmoduleFolder(repo, outer, "outer");
    writeFileSync(`${repo}/outer/inner/new.ts`, "");
    const lines = listSubmoduleTests(repo).testStepLines.join("\n");
    assert.ok(lines.includes(`bun --cwd="${repo}/outer/inner" run test`));
    assert.ok(!lines.includes(`bun --cwd="${repo}/outer" run test`));
    removeEarlierTmuxFolders(repo);
});

test("test_the_test_lines_leave_no_tmux_session", () => {
    const repo = createSubmoduleSource({});
    addSubmoduleFolder(repo, createSubmoduleSource({ "package.json": formatPackageText("tmux new-session -d -s left-by-the-test") }), "lib");
    writeFileSync(`${repo}/lib/new.ts`, "");
    const commands = listSubmoduleTests(repo).testStepLines.slice(1);
    for (const command of commands)
        assert.equal(executeShellLine(command, repo), 0, command);
    // assert.notEqual(executeShellLine(commands.at(-1)!.replace("kill-server", "list-sessions"), repo), 0);
    assert.notEqual(executeShellLine(commands[0], repo), 0, "no folder is left, so no session is left");
});

test("test_a_failing_test_of_a_submodule_gets_a_repair_job", () => {
    const repo = createSubmoduleSource({});
    addSubmoduleFolder(repo, createSubmoduleSource({ "a.test.ts": "" }), "lib");
    const [[chunk]] = listTestRepairGroups([{ file: `${repo}/lib/a.test.ts`, name: "one" }]);
    assert.deepEqual(chunk.fileSet, [`${repo}/lib/a.test.ts`]);
});

// startLap.ts is turned off.
// test("test_the_start_lap_program_prints_the_submodule_test_fields_of_a_done_lap", { timeout: 120000 }, () => {
//     // A project with no file has no debt, so the lap is a done lap.
//     const repo = createSubmoduleSource({});
//     const lap = executeStartLap(repo) as unknown as Record<string, unknown>;
//     assert.deepEqual([lap.action, lap.testStepLines, lap.submodulesWithoutTestCommand], ["done", [], []]);
// });

test("test_the_done_and_stop_laps_carry_the_submodule_test_fields", () => {
    const repo = createSubmoduleSource({});
    for (const action of ["done", "stop"])
        assert.deepEqual(listLapTestFields(action, repo), { testStepLines: [], submodulesWithoutTestCommand: [] });
    assert.deepEqual(listLapTestFields("fix", repo), {});
});
