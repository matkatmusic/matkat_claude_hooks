// The sketch loop: each box of clear-debt-ratchet-sketch.mmd, run with fake agents.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSplitJobLines } from "./buildSplitJobLines.ts";
import { createProgramFailure, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createCodeChange, createExitLap, createFixLapsThenExit, createSketchLap, executeFixLap, listCallsAroundWork } from "./sketchLoop.workflowTestHelpers.ts";

test("test_B_RENAME_FILES_to_B_DEBT_FIXING_LOOP_START", async () => {
    const renamed = { nameGroups: [], leftoverLines: ["leftover: /repo/a.ts: ./bad_name"] };
    const run = await executeFixLap(createSketchLap(SketchBlock.B_RENAME_FILES, { fileNameRename: true }), { "program:renameDebtFiles": [renamed] });
    assert.deepEqual(run.calls, listCallsAroundWork(["program:renameDebtFiles", "rename-leftovers"]));
});

test("test_B_SPLIT_FILES_to_B_DEBT_FIXING_LOOP_START", async () => {
    const lap = createSketchLap(SketchBlock.B_SPLIT_FILES, { splitFiles: ["/repo/a.css"], maxFileLines: 150 });
    const run = await executeFixLap(lap, { "program:splitLongFiles": [{ leftFiles: ["/repo/a.css"] }] });
    assert.deepEqual(run.calls, listCallsAroundWork(["program:splitLongFiles", "split:/repo/a.css"]));
});

test("test_the_split_job_of_a_typescript_file_gets_the_split_job_lines_of_the_skill", async () => {
    const lap = createSketchLap(SketchBlock.B_SPLIT_FILES, { splitFiles: ["/repo/a.ts"], maxFileLines: 150 });
    const run = await executeFixLap(lap, { "program:splitLongFiles": [{ leftFiles: ["/repo/a.ts"] }] });
    assert.equal(run.promptsByLabel["split:/repo/a.ts"].includes(buildSplitJobLines("/repo/a.ts", "150").join("\n")), true);
});

test("test_the_split_job_of_a_python_file_gets_the_split_job_lines_of_the_skill", async () => {
    const lap = createSketchLap(SketchBlock.B_SPLIT_FILES, { splitFiles: ["/repo/a.py"], maxFileLines: 150 });
    const run = await executeFixLap(lap, { "program:splitLongFiles": [{ leftFiles: ["/repo/a.py"] }] });
    assert.equal(run.promptsByLabel["split:/repo/a.py"].includes(buildSplitJobLines("/repo/a.py", "150").join("\n")), true);
});

test("test_B_RENAME_FUNCTIONS_to_B_DEBT_FIXING_LOOP_START", async () => {
    const lap = createSketchLap(SketchBlock.B_RENAME_FUNCTIONS, { renames: [{ path: "/repo/a.ts", functionName: "thing" }] });
    // const run = await executeFixLap(lap, { "name:thing": [{ newName: "getThing" }], "rename-run": [{ failedRenames: [], leftLines: [] }] });
    // assert.deepEqual(run.calls, listCallsAroundWork(["name:thing", "rename-run"]));
    // const run = await executeFixLap(lap, { "name-picks": [{ picks: [{ path: "/repo/a.ts", functionName: "thing", newName: "getThing" }] }], "rename-run": [{ failedRenames: [], leftLines: [] }] });
    // assert.deepEqual(run.calls, listCallsAroundWork(["name-picks", "rename-run"]));
    const run = await executeFixLap(lap, { "names:/repo/a.ts": [{ names: [{ path: "/repo/a.ts", functionName: "thing", newName: "getThing" }] }], "rename-run": [{ failedRenames: [], leftLines: [] }] });
    assert.deepEqual(run.calls, listCallsAroundWork(["names:/repo/a.ts", "rename-run"]));
});

test("test_local_function_names_go_to_the_fix_workflow", async () => {
    const lap = createSketchLap(SketchBlock.B_RENAME_FUNCTIONS, { fixScriptPath: "/repo/fix.js" });
    const run = await executeFixLap(lap, {}, { "/repo/fix.js": { filesWithoutReport: [], leftForYouLines: [] } });
    assert.deepEqual(run.calls, listCallsAroundWork(["workflow:/repo/fix.js"]));
});

test("test_B_REFACTOR_LONG_FUNCTIONS_to_B_DEBT_FIXING_LOOP_START", async () => {
    const lap = createSketchLap(SketchBlock.B_REFACTOR_LONG_FUNCTIONS, { fixScriptPath: "/repo/fix.js" });
    const run = await executeFixLap(lap, {}, { "/repo/fix.js": { filesWithoutReport: [], leftForYouLines: [] } });
    assert.deepEqual(run.calls, listCallsAroundWork(["workflow:/repo/fix.js"]));
});

test("test_B_FIX_TEST_FILE_FORM_DEBT_to_B_DEBT_FIXING_LOOP_START", async () => {
    const lap = createSketchLap(SketchBlock.B_FIX_TEST_FILE_FORM_DEBT, { fixScriptPath: "/repo/fix.js" });
    const run = await executeFixLap(lap, {}, { "/repo/fix.js": { filesWithoutReport: [], leftForYouLines: [] } });
    assert.deepEqual(run.calls, listCallsAroundWork(["workflow:/repo/fix.js"]));
});

test("test_B_FIX_OTHER_DEBT_to_B_DEBT_FIXING_LOOP_START", async () => {
    const lap = createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { fixScriptPath: "/repo/fix.js" });
    const run = await executeFixLap(lap, {}, { "/repo/fix.js": { filesWithoutReport: [], leftForYouLines: [] } });
    assert.deepEqual(run.calls, listCallsAroundWork(["workflow:/repo/fix.js"]));
});

test("test_B_CONVERT_GLOBAL_VARIABLES_to_B_DEBT_FIXING_LOOP_START", async () => {
    const lap = createSketchLap(SketchBlock.B_CONVERT_GLOBAL_VARIABLES, { valueScriptPath: "/repo/values.js" });
    const run = await executeFixLap(lap, {}, { "/repo/values.js": { sourcesWithoutReport: [], leftForYouLines: [] } });
    assert.deepEqual(run.calls, listCallsAroundWork(["workflow:/repo/values.js"]));
});

// test("test_B_FIX_TYPE_CHECK_DEBT_to_B_DEBT_FIXING_LOOP_START", async () => {
//     const lap = createSketchLap(SketchBlock.B_FIX_TYPE_CHECK_DEBT, { repairJobs: [{ filePath: "/repo/a.ts", problems: ["line 1: TS2322"] }] });
test("test_the_other_debt_box_runs_a_repair_helper_of_a_type_error", async () => {
    const lap = createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { repairJobs: [{ filePath: "/repo/a.ts", problems: ["line 1: TS2322"] }] });
    const run = await executeFixLap(lap);
    assert.deepEqual(run.calls, listCallsAroundWork(["repair:/repo/a.ts"]));
    assert.ok(run.promptsByLabel["repair:/repo/a.ts"].includes("--kind typeError"));
});

// Turned off: B_REMEMBER_TEST_SUITE_RESULT is out of use. sketchLoopStopBoxes.workflow.test.ts checks B_RETRY_STUCK_ITEMS.
// test("test_B_REMEMBER_TEST_SUITE_RESULT_to_B_DEBT_FIXING_LOOP_START", async () => {
//     const exit = createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
//     const run = await executeLoopWorkflow({
//         "program:startSketchLap": [exit, exit],
//         "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE), createCodeChange(SketchBlock.B_RUN_IS_COMPLETE)],
//         "test-run": [{ hasPassed: true, failingTests: [], startError: "", note: "" }],
//         "program:recordFailingTests": [{ block: SketchBlock.B_REMEMBER_TEST_SUITE_RESULT, groups: [], failingTests: [] }],
//     });
//     assert.deepEqual(run.calls.slice(1), ["test-run", "program:startSketchLap", "test-run", "program:end"]);
//     assert.deepEqual(run.programs.slice(2, 4), ["checkCodeChange", "recordFailingTests"]);
// });

test("test_the_loop_has_no_lap_limit", async () => {
    const laps = createFixLapsThenExit(15);
    const run = await executeLoopWorkflow({ "program:startSketchLap": laps, "program:checkCodeChange": [createCodeChange()] });
    const lapCalls: string[] = [];
    // The first scan is in program:start, so the program files are counted, not the agents.
    for (const call of run.programs) {
        const isLapCall = call === "startSketchLap";
        if (isLapCall)
            lapCalls.push(call);
    }
    assert.equal(lapCalls.length, 16);
    assert.equal(run.report.lapCount, 15);
    assert.equal(run.report.stopBlock, SketchBlock.B_RUN_IS_COMPLETE);
});

test("test_a_failed_lap_program_ends_the_run_and_closes_tmux", async () => {
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_FIX_OTHER_DEBT), createProgramFailure("boom")] });
    assert.equal(run.report.failedProgram?.name, "program:startSketchLap");
    assert.deepEqual(run.calls, ["program:start", "program:startSketchLap", "program:closeTmuxFolders"]);
    assert.equal(run.report.stopBlock, null);
});

test("test_the_report_holds_the_missing_tools_of_the_run_start", async () => {
    // const run = await executeLoopWorkflow({ "program:recordTypeBaseline": [{ missingTools: ["no-pyright-x"] }], "program:startSketchLap": [createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED)] });
    const run = await executeLoopWorkflow({ "program:recordTypeBaseline": [{ missingTools: ["no-pyright-x"] }], "program:startSketchLap": [createExitLap()] });
    assert.deepEqual(run.report.missingTools, ["no-pyright-x"]);
});

test("test_each_lap_logs_its_box", async () => {
    const run = await executeFixLap(createSketchLap(SketchBlock.B_FIX_OTHER_DEBT));
    assert.deepEqual(run.logs, [SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
});

test("test_a_box_with_no_branch_fails_the_run", async () => {
    const answers = {
        "program:startSketchLap": [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)],
        "program:checkCodeChange": [createCodeChange()],
        "test-run": [{ hasPassed: false, failingTests: [], startError: "", note: "" }],
        "program:recordFailingTests": [{ block: SketchBlock.B_RENAME_FILES, groups: [], failingTests: [] }],
    };
    await assert.rejects(executeLoopWorkflow(answers), new RegExp(SketchBlock.B_RENAME_FILES));
});

test("test_B_DEBT_FIXING_LOOP_START_to_B_GET_ALL_FILES_IN_REPO", async () => {
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED)] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createExitLap()] });
    // assert.deepEqual(run.calls.slice(0, 3), ["program:clearAnswers", "program:recordTypeBaseline", "program:startSketchLap"]);
    assert.deepEqual(run.programs.slice(0, 2), ["recordTypeBaseline", "startSketchLap"]);
});

test("test_the_report_step_adds_the_fields_of_the_report_program", async () => {
    // const stop = createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED, { debtCounts: { other: 1 } });
    const stop = createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP, { debtCounts: { other: 1 } });
    const fields = { changedFilesCount: 2, changedFilesPath: "/repo/changed.txt", debtCounts: { other: 1 }, remainingDebtPath: "/repo/remaining.txt", lostTests: [] };
    const run = await executeLoopWorkflow({ "program:startSketchLap": [stop], "program:writeRunReport": [fields] });
    // assert.ok(run.promptsByLabel["program:writeRunReport"]?.includes(`{"other":1}`));
    assert.ok(run.promptsByLabel["program:end"]?.includes(`{"other":1}`));
    // assert.deepEqual([run.report.stopBlock, run.report.changedFilesCount, run.report.remainingDebtPath], [SketchBlock.B_STOP_NO_DEBT_REMOVED, 2, "/repo/remaining.txt"]);
    assert.deepEqual([run.report.stopBlock, run.report.changedFilesCount, run.report.remainingDebtPath], [SketchBlock.B_RUN_IS_COMPLETE, 2, "/repo/remaining.txt"]);
});
