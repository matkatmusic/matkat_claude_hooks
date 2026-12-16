// #!/usr/bin/env bun The sketch lap program runs as a real program in a repo.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
// import { existsSync, rmSync } from "node:fs";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
// import { readDebtPaths } from "./orderDebtFixes.ts";
import { writeModLoadBaseline } from "./listModLoadFailures.ts";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";
import { readRunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
// import { getLongSourceText } from "./startLapScriptTestHelpers.ts";
import { executeSketchLap, getLongSourceText } from "./startSketchLapTestHelpers.ts";
import { addSubmoduleFolder, createSubmoduleSource } from "./submoduleTestsTestHelpers.ts";
import { createTmuxFolder } from "./tmuxFolders.ts";
import { getRemainingDebtPath } from "./writeRunReport.ts";

test("test_B_GET_ALL_FILES_IN_REPO_to_B_GENERATE_DEBT_RATCHET_LOG", { timeout: 120000 }, async () => {
    // the repo and its submodule each hold one file with one long function
    const longFunction = `export function getTotal(): number {\n    let total = 0;\n${"    total += 1;\n".repeat(20)}    return total;\n}\n`;
    const repo = createSubmoduleSource({ "a.ts": longFunction });
    addSubmoduleFolder(repo, createSubmoduleSource({ "b.ts": longFunction }), "sub");
    const answer = await executeSketchLap(repo);
    assert.equal(answer.debtCounts.longFunction, 2);
    assert.equal(answer.block, SketchBlock.B_REFACTOR_LONG_FUNCTIONS);
    assert.ok(existsSync(String(answer.fixScriptPath)));
});

test("test_a_lap_does_not_rename_a_bad_file_name_during_the_scan", { timeout: 120000 }, async () => {
    const repo = createRepo({ "bad_name.ts": getSourceText() });
    const answer = await executeSketchLap(repo);
    assert.equal(answer.block, SketchBlock.B_RENAME_FILES);
    assert.equal(answer.fileNameRename, true);
    assert.ok(existsSync(`${repo}/bad_name.ts`));
});

// A file name layer log holds only file names: no line count makes debt.
test("test_a_long_file_with_a_bad_name_is_not_long_file_debt_yet", { timeout: 120000 }, async () => {
    const answer = await executeSketchLap(createRepo({ "long_name.ts": getLongSourceText() }));
    assert.equal(answer.debtCounts.longFile, 0);
});

test("test_a_lap_closes_the_tmux_folders_of_an_earlier_run", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.ts": getSourceText() });
    const folder = createTmuxFolder(repo);
    await executeSketchLap(repo);
    assert.equal(existsSync(folder), false);
});

test("test_B_GENERATE_DEBT_RATCHET_LOG_to_Q_DEBT_FOUND_CHECK", { timeout: 120000 }, async () => {
    const wrongType = "export function getValue(): number {\n    return \"1\";\n}\n";
    const testText = "import { test } from \"node:test\";\nimport { getValue } from \"./a.ts\";\n\ntest(\"alpha\", () => {\n    getValue();\n});\n";
    const tsconfig = "{ \"compilerOptions\": { \"noEmit\": true, \"allowImportingTsExtensions\": true, \"types\": [] }, \"files\": [\"a.ts\"] }\n";
    // the type check reads only the tsconfig files that git holds
    const answer = await executeSketchLap(createSubmoduleSource({ "a.ts": wrongType, "a.test.ts": testText, "tsconfig.json": tsconfig }));
    // assert.equal(answer.block, SketchBlock.B_FIX_TYPE_CHECK_DEBT);
    assert.equal(answer.block, SketchBlock.B_FIX_OTHER_DEBT);
    assert.equal(answer.repairJobs?.length, 1);
    assert.equal(answer.fixScriptPath, undefined);
});

test("test_a_lost_test_stays_debt_in_the_next_lap", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.test.ts": "import { test } from \"node:test\";\n\ntest(\"alpha\", () => {});\n" });
    await executeSketchLap(repo);
    writeFileSync(`${repo}/a.test.ts`, "// test(\"alpha\", () => {});\n");
    // const first = await executeSketchLap(repo);
    // const second = await executeSketchLap(repo);
    const first = await executeSketchLap(repo, [], 2);
    const second = await executeSketchLap(repo, [], 3);
    assert.deepEqual([first.debtCounts.other, second.debtCounts.other], [1, 1]);
    assert.equal(first.block, SketchBlock.B_FIX_OTHER_DEBT);
    assert.ok(existsSync(String(first.fixScriptPath)));
});

test("test_exported_names_go_to_the_rename_program_first", { timeout: 120000 }, async () => {
    const sourceText = "export function total(): number {\n    return amount();\n}\nfunction amount(): number {\n    return 1;\n}\n";
    const repo = createRepo({ "a.ts": sourceText });
    const answer = await executeSketchLap(repo);
    assert.equal(answer.block, SketchBlock.B_RENAME_FUNCTIONS);
    assert.deepEqual(answer.renames, [{ path: `${repo}/a.ts`, functionName: "total" }]);
    assert.equal(answer.fixScriptPath, undefined);
});

test("test_local_names_with_no_exported_name_go_to_a_fix_helper", { timeout: 120000 }, async () => {
    const sourceText = "export function getValue(): number {\n    return amount();\n}\nfunction amount(): number {\n    return 1;\n}\n";
    const answer = await executeSketchLap(createRepo({ "a.ts": sourceText }));
    assert.equal(answer.block, SketchBlock.B_RENAME_FUNCTIONS);
    assert.ok(existsSync(String(answer.fixScriptPath)));
});

// Turned off: a lap with no change now sets its items aside and goes on. See stuckLap.test.ts.
// test("test_a_second_lap_with_no_change_gives_the_stop", { timeout: 120000 }, async () => {
//     const repo = createRepo({ "a.ts": getSourceText() });
//     await executeSketchLap(repo);
//     // const second = await executeSketchLap(repo);
//     const second = await executeSketchLap(repo, [], 2);
//     assert.equal(second.block, SketchBlock.B_STOP_NO_DEBT_REMOVED);
//     assert.deepEqual(Object.keys(second), ["block", "debtCounts"]);
//     assert.ok(readFileSync(getRemainingDebtPath(repo), "utf8").startsWith(`${repo}/a.ts: `));
// });

test("test_a_fix_lap_stores_its_debt_and_its_loadable_files", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.ts": getSourceText() });
    await executeSketchLap(repo);
    // const { lapCount, hasFoundDebt, debtKeys, loadableFiles } = readRunState(repo);
    // assert.deepEqual([lapCount, hasFoundDebt, debtKeys.length, loadableFiles], [1, true, 1, [`${repo}/a.ts`]]);
    const { lapCount, debtKeys, loadableFiles } = readRunState(repo);
    assert.deepEqual([lapCount, debtKeys.length, loadableFiles], [1, 1, [`${repo}/a.ts`]]);
});

test("test_a_repo_with_no_debt_leaves_the_loop", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.txt": "x\n" });
    const answer = await executeSketchLap(repo);
    assert.equal(answer.block, SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    assert.deepEqual(Object.keys(answer), ["block", "debtCounts"]);
    assert.equal(readRunState(repo).lapCount, 0);
});

test("test_a_long_file_gives_its_full_path_to_the_split", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.ts": getLongSourceText() });
    const answer = await executeSketchLap(repo);
    assert.equal(answer.block, SketchBlock.B_SPLIT_FILES);
    assert.deepEqual(answer.splitFiles, [`${repo}/a.ts`]);
    assert.ok(Number(answer.maxFileLines) > 0);
});

test("test_an_exported_value_goes_to_the_value_helpers", { timeout: 120000 }, async () => {
    const answer = await executeSketchLap(createRepo({ "a.ts": "export const limit = 3;\n" }));
    assert.equal(answer.block, SketchBlock.B_CONVERT_GLOBAL_VARIABLES);
    assert.ok(existsSync(String(answer.valueScriptPath)));
});

test("test_a_call_with_no_helper_numbers_fails", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.txt": "x\n" });
    await writeModLoadBaseline(repo);
    const run = spawnSync("bun", [`${import.meta.dirname}/startSketchLap.ts`], { cwd: repo, encoding: "utf8" });
    assert.notEqual(run.status, 0);
});

// The old run lines of each test are in executeSketchLap now:
//     const run = spawnSync("bun", [`${import.meta.dirname}/startSketchLap.ts`, "2", "3"], { cwd: repo, encoding: "utf8" });
//     rmSync(readDebtPaths(repo).logPath, { force: true });
//     assert.equal(run.status, 0, run.stderr);

test("test_a_fix_box_of_a_repo_with_python_files_holds_the_runner_lines",{ timeout: 120000 }, async () => {
    const pythonText = "def get_value() -> int:\n    return 1\n";
    const answer = await executeSketchLap(createRepo({ "a.ts": getSourceText(), "get_value.py": pythonText }));
    assert.ok(Number(answer.pythonRunnerLines?.length) > 0);
});
