// The rename part of the loop workflow, run alone with fake agents.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createGroup, createNameAnswers } from "./clearDebtLoopFileNames.workflowTestHelpers.ts";
import { executeRenamePart } from "./clearDebtLoopRename.workflowTestHelpers.ts";
import { buildRenameWordLines } from "./buildRenameJobLines.ts";

test("test_a_ran_scan_result_marks_the_next_scan_as_run", async () => {
    const { result } = await executeRenamePart("(storeScanResult({ scanResult: 'ran' }), nextScan.hasRun)", {});
    assert.equal(result, true);
});

test("test_a_dead_or_not_run_scan_result_changes_nothing", async () => {
    const { result } = await executeRenamePart("(storeScanResult(null), storeScanResult({ scanResult: 'notRun' }), nextScan.hasRun)", {});
    assert.equal(result, false);
});

test("test_a_failed_scan_result_sets_the_failed_program", async () => {
    const { result } = await executeRenamePart("(storeScanResult({ scanResult: 'failed', programError: 'boom' }), report.failedProgram)", {});
    assert.deepEqual(result, { name: "program:startSketchLap", error: "boom" });
});

test("test_B_RENAME_FILES_gives_the_leftover_lines_to_one_editor_agent", async () => {
    const answers = { "program:renameDebtFiles": [{ nameGroups: [], leftoverLines: ["leftover: run.txt:1: bun a-b.ts"] }] };
    const run = await executeRenamePart("executeFileRename()", answers);
    assert.deepEqual(run.calls, ["program:renameDebtFiles", "rename-leftovers"]);
    assert.equal(run.result, true);
});

test("test_B_RENAME_FILES_with_no_leftover_line_runs_no_editor_agent", async () => {
    const answers = { "program:renameDebtFiles": [{ nameGroups: [], leftoverLines: [] }] };
    const run = await executeRenamePart("executeFileRename()", answers);
    assert.deepEqual(run.calls, ["program:renameDebtFiles"]);
    assert.equal(run.result, true);
});

test("test_B_RENAME_FILES_gives_a_name_group_to_a_pick_agent", async () => {
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const answers = createNameAnswers([group]);
    answers["program:renameDebtFiles"] = [{ nameGroups: [group], leftoverLines: [] }];
    const run = await executeRenamePart("executeFileRename()", answers);
    assert.deepEqual(run.calls, ["program:renameDebtFiles", "file-names:/repo/a_b.ts", "program:applyFileNamePicks"]);
});

test("test_B_RENAME_FILES_gives_the_leftover_lines_of_picked_names_to_one_editor_agent", async () => {
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const answers = createNameAnswers([group]);
    answers["program:applyFileNamePicks"] = [{ leftoverLines: ["leftover: run.txt:1: bun a_b.ts"] }];
    const run = await executeRenamePart(`executeFileNames(${JSON.stringify([group])})`, answers);
    assert.deepEqual(run.calls, ["file-names:/repo/a_b.ts", "program:applyFileNamePicks", "rename-leftovers"]);
    assert.equal(run.result, true);
});

test("test_a_python_file_rename_starts_the_repair_agent_with_no_line", async () => {
    // the program renamed a Python file and found no place
    const answers = { "program:renameDebtFiles": [{ nameGroups: [], leftoverLines: [], oldPythonStems: ["foo_bar"] }] };
    // run the file rename box
    const run = await executeRenamePart("executeFileRename()", answers);
    // the repair agent runs, so it searches the names built at run time
    assert.deepEqual(run.calls, ["program:renameDebtFiles", "rename-leftovers"]);
});

test("test_B_RENAME_FILES_stops_when_the_program_fails", async () => {
    const answers = { "program:renameDebtFiles": [{ hasProgramFailed: true, programError: "name taken" }] };
    const run = await executeRenamePart("executeFileRename()", answers);
    assert.equal(run.result, false);
});

test("test_B_RENAME_FUNCTIONS_goes_on_after_a_failed_rename_with_no_record_program", async () => {
    // the next scan finds the debt again, so no program records the failed rename
    // const answers = { "name:value": [{ newName: "getValue" }], "rename-run": [{ failedRenames: [{ path: "/repo/a.ts", functionName: "value", error: "taken" }], leftLines: [] }], "program:failedRenames": [{}] };
    const answers = { "names:/repo/a.ts": [{ names: [{ path: "/repo/a.ts", functionName: "value", newName: "getValue" }] }], "rename-run": [{ failedRenames: [{ path: "/repo/a.ts", functionName: "value", error: "taken" }], leftLines: [] }], "program:failedRenames": [{}] };
    const renames = [{ path: "/repo/a.ts", functionName: "value" }];
    const run = await executeRenamePart(`executeRenames(${JSON.stringify(renames)})`, answers);
    // assert.deepEqual(run.calls, ["name:value", "rename-run"]);
    assert.deepEqual(run.calls, ["names:/repo/a.ts", "rename-run"]);
    assert.equal(run.result, true);
});

// The N-files version replaces the one agent for all functions: it starts one agent for each group of files.
// test("test_B_RENAME_FUNCTIONS_asks_one_agent_for_the_names_of_all_functions", async () => {
//     const renames = [{ path: "/repo/a.ts", functionName: "alpha" }, { path: "/repo/b.ts", functionName: "beta" }, { path: "/repo/c.ts", functionName: "gamma" }];
//     const picks = [{ path: "/repo/a.ts", functionName: "alpha", newName: "getAlpha" }, { path: "/repo/b.ts", functionName: "beta", newName: "getBeta" }, { path: "/repo/c.ts", functionName: "gamma", newName: "getGamma" }];
//     const answers = { "name-picks": [{ picks }], "rename-run": [{ failedRenames: [], leftLines: [] }] };
//     const run = await executeRenamePart(`executeRenames(${JSON.stringify(renames)})`, answers);
//     assert.deepEqual(run.calls, ["name-picks", "rename-run"]);
//     for (const pick of picks)
//         assert.ok(run.promptsByLabel["name-picks"].includes(pick.functionName));
//     assert.ok(run.promptsByLabel["rename-run"].includes("'getGamma'"));
// });

test("test_the_rename_run_prompt_holds_the_word_lines_of_the_skill_function_around_the_commands", async () => {
    const renames = [{ path: "/repo/a.ts", functionName: "value" }];
    const answers = { "names:/repo/a.ts": [{ names: [{ path: "/repo/a.ts", functionName: "value", newName: "getAValue" }] }], "rename-run": [{ failedRenames: [], leftLines: [] }] };
    const run = await executeRenamePart(`executeRenames(${JSON.stringify(renames)})`, answers);
    const words = buildRenameWordLines("/skill", "/repo");
    const prompt = run.promptsByLabel["rename-run"];
    assert.equal(prompt.startsWith(words.before.join("\n")), true);
    assert.equal(prompt.includes(words.after.join("\n")), true);
});

test("test_B_RENAME_FUNCTIONS_matches_picks_by_path_and_function_name", async () => {
    // two files hold a function with the same name
    const renames = [{ path: "/repo/a.ts", functionName: "value" }, { path: "/repo/b.ts", functionName: "value" }];
    // const picks = [{ path: "/repo/b.ts", functionName: "value", newName: "getBValue" }, { path: "/repo/a.ts", functionName: "value", newName: "getAValue" }];
    // const answers = { "name-picks": [{ picks }], "rename-run": [{ failedRenames: [], leftLines: [] }] };
    const answers = { "names:/repo/a.ts": [{ names: [{ path: "/repo/a.ts", functionName: "value", newName: "getAValue" }] }], "names:/repo/b.ts": [{ names: [{ path: "/repo/b.ts", functionName: "value", newName: "getBValue" }] }], "rename-run": [{ failedRenames: [], leftLines: [] }] };
    const run = await executeRenamePart(`executeRenames(${JSON.stringify(renames)})`, answers);
    const prompt = run.promptsByLabel["rename-run"];
    assert.ok(prompt.includes("'/repo/a.ts' 'value' 'getAValue'"));
    assert.ok(prompt.includes("'/repo/b.ts' 'value' 'getBValue'"));
});

// The N-files version gives NEW_NAME to a function that the answer leaves out: it throws no error.
// test("test_B_RENAME_FUNCTIONS_throws_when_the_answer_leaves_a_function_out", async () => {
//     const renames = [{ path: "/repo/a.ts", functionName: "alpha" }, { path: "/repo/b.ts", functionName: "beta" }];
//     const answers = { "name-picks": [{ picks: [{ path: "/repo/a.ts", functionName: "alpha", newName: "getAlpha" }] }] };
//     await assert.rejects(executeRenamePart(`executeRenames(${JSON.stringify(renames)})`, answers), /picked no name for beta in \/repo\/b\.ts/);
// });
