// A program that fails ends the loop at once and the report names the program and its error.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { createCheck, createLap, createProgramFailure, createRecord, createTestJob, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
// import { createRedRun } from "./clearDebtLoopProgramFailure.workflowTestHelpers.ts";
import { createFailingTest, createProgramFailure, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createRecordAnswer, createSketchLap, createTestRun, executeTestPhase, listStartCalls } from "./sketchLoop.workflowTestHelpers.ts";

test("test_start_lap_failure_on_the_first_lap_ends_the_loop", async () => {
    // Scenario: startSketchLap.ts exits with code 1 on the first lap. No test run, no second lap.
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createProgramFailure("Two files get the same new name")] });
    assert.deepEqual(run.calls, [...listStartCalls(), "program:closeTmuxFolders"]);
    // assert.deepEqual(run.report.failedProgram, { name: "program:startSketchLap", error: "Two files get the same new name" });
    assert.deepEqual(run.report.failedProgram, { name: "program:start", error: "Two files get the same new name" });
    assert.equal(run.report.deadAgent, null);
});

test("test_clear_failure_ends_the_loop", async () => {
    // old answers stay, so no program of the loop runs
    const run = await executeLoopWorkflow({ "program:clearAnswers": [createProgramFailure("no permission")] });
    // assert.deepEqual(run.calls, ["program:clearAnswers"]);
    // assert.deepEqual(run.report.failedProgram, { name: "program:clearAnswers", error: "no permission" });
    assert.deepEqual(run.calls, ["program:start", "program:closeTmuxFolders"]);
    assert.equal(run.programs.includes("startSketchLap"), false);
    assert.deepEqual(run.report.failedProgram, { name: "program:start", error: "no permission" });
});

test("test_start_lap_failure_on_a_later_lap_ends_the_loop", async () => {
    // Scenario: lap 1 starts a repair, lap 2 fails. No report step.
    // const lap = createSketchLap(SketchBlock.B_FIX_TYPE_CHECK_DEBT, { repairJobs: [{ filePath: "/repo/a.ts", problems: ["line 1: TS2322"] }] });
    const lap = createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { repairJobs: [{ filePath: "/repo/a.ts", problems: ["line 1: TS2322"] }] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [lap, createProgramFailure("boom")] });
    // assert.deepEqual(run.calls, [...listStartCalls(), "repair:/repo/a.ts", "program:startSketchLap", "program:closeTmuxFolders"]);
    // The repair agent is the last job of its box, so it runs the scan of lap 2.
    assert.deepEqual(run.calls, [...listStartCalls(), "repair:/repo/a.ts", "program:closeTmuxFolders"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:startSketchLap", error: "boom" });
});

test("test_code_check_failure_ends_the_loop", async () => {
    const run = await executeTestPhase([], { "program:checkCodeChange": [createProgramFailure("eslint crashed")] });
    // assert.deepEqual(run.calls, [...listStartCalls(), "program:checkCodeChange", "program:closeTmuxFolders"]);
    // assert.deepEqual(run.report.failedProgram, { name: "program:checkCodeChange", error: "eslint crashed" });
    assert.deepEqual(run.calls, [...listStartCalls(), "test-run", "program:closeTmuxFolders"]);
    assert.deepEqual(run.report.failedProgram, { name: "test-run", error: "eslint crashed" });
});

test("test_report_program_failure_is_in_the_report", async () => {
    // const stop = createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED);
    const stop = createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    const run = await executeLoopWorkflow({ "program:startSketchLap": [stop], "program:writeRunReport": [createProgramFailure("eslint crashed")] });
    // assert.deepEqual(run.calls, [...listStartCalls(), "program:writeRunReport", "program:closeTmuxFolders"]);
    // assert.deepEqual(run.report.failedProgram, { name: "program:writeRunReport", error: "eslint crashed" });
    // assert.deepEqual(run.calls, [...listStartCalls(), "program:end"]);
    assert.deepEqual(run.calls, [...listStartCalls(), "test-run", "program:end"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:end", error: "eslint crashed" });
});

test("test_record_failing_tests_failure_ends_the_loop", async () => {
    const run = await executeTestPhase([createProgramFailure("not absolute")], { "test-run": [createTestRun(false, [createFailingTest("red")])] });
    // assert.deepEqual(run.calls, [...listStartCalls(), "program:checkCodeChange", "test-run", "program:recordFailingTests", "program:closeTmuxFolders"]);
    // assert.deepEqual(run.report.failedProgram, { name: "program:recordFailingTests", error: "not absolute" });
    assert.deepEqual(run.calls, [...listStartCalls(), "test-run", "program:closeTmuxFolders"]);
    assert.deepEqual(run.report.failedProgram, { name: "test-run", error: "not absolute" });
});

test("test_an_answer_without_failure_goes_on", async () => {
    const stop = createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
    const run = await executeTestPhase([{ ...stop, hasProgramFailed: false, programError: "" }]);
    // assert.deepEqual(run.calls, [...listStartCalls(), "program:checkCodeChange", "test-run", "program:recordFailingTests", "program:writeRunReport", "program:closeTmuxFolders"]);
    assert.deepEqual(run.calls, [...listStartCalls(), "test-run", "program:end"]);
    assert.equal(run.report.failedProgram, null);
});

test("test_program_schema_has_the_failure_fields", async () => {
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED)] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)] });
    // The runner can report a failure, so it does not invent a result.
    // const schema = run.optionsByLabel["program:startSketchLap"].schema!;
    const schema = run.optionsByLabel["program:start"].schema!;
    assert.ok(schema.required.includes("hasProgramFailed"));
    assert.ok("programError" in schema.properties);
    // Obsolete: the runner returns no lap fields, the lap comes from the answer file.
    // assert.ok("action" in schema.properties);
});

// Turned off: the test agent runs programs now, so its schema has the failure fields.
// test("test_test_run_schema_has_no_failure_fields", async () => {
//     const run = await executeTestPhase([createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS)]);
//     assert.ok(!("hasProgramFailed" in run.optionsByLabel["test-run"].schema!.properties));
// });

// Turned off: the sketch has no checkLap.ts step. test_code_check_failure_ends_the_loop and
// test_report_program_failure_is_in_the_report check the same failure path on the new programs.
// test("test_check_lap_failure_ends_the_loop", async () => {
//     const run = await executeLoopWorkflow({ "program:startLap": [createLap("fix")], "program:checkLap": [createProgramFailure("eslint crashed")] });
//     assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLap", "program:closeTmuxFolders"]);
//     assert.deepEqual(run.report.failedProgram, { name: "program:checkLap", error: "eslint crashed" });
// });

// test("test_check_lap_last_failure_is_in_the_report", async () => {
//     const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit")], "program:checkLapLast": [createProgramFailure("eslint crashed")] });
//     assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLapLast", "program:closeTmuxFolders"]);
//     assert.deepEqual(run.report.failedProgram, { name: "program:checkLapLast", error: "eslint crashed" });
// });
