// The rename part of the loop workflow, run alone with fake agents.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createGroup, createNameAnswers } from "./clearDebtLoopFileNames.workflowTestHelpers.ts";
import { executeRenamePart } from "./clearDebtLoopRename.workflowTestHelpers.ts";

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
