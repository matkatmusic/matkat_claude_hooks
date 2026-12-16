// The test phase and the stop boxes of clear-debt-ratchet-sketch.mmd, run with fake agents.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createCodeChange, createFixRecord, createRecordAnswer, createRedTests, createSketchLap, createStopRecord, createTestRun, executeTestPhase, listFixCalls, listTestPhaseCalls } from "./sketchLoop.workflowTestHelpers.ts";

// Turned off: B_STOP_NO_DEBT_REMOVED is out of use.
// test("test_B_STOP_NO_DEBT_REMOVED_to_B_REPORT_CHANGES_TO_USER", async () => {
//     const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED)] });
//     assert.deepEqual(run.calls.slice(1), ["program:end"]);
//     assert.equal(run.report.stopBlock, SketchBlock.B_STOP_NO_DEBT_REMOVED);
// });

test("test_B_RUN_IS_COMPLETE_to_B_REPORT_CHANGES_TO_USER", async () => {
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)], "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_IS_COMPLETE)] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)], "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE)], "program:recordFailingTests": [createRecordAnswer(SketchBlock.B_RUN_IS_COMPLETE)] });
    assert.deepEqual(run.calls.slice(1), ["test-run", "program:end"]);
    assert.equal(run.report.stopBlock, SketchBlock.B_RUN_IS_COMPLETE);
});

test("test_B_RUN_FULL_TEST_SUITE_to_Q_FULL_SUITE_PASSED_CHECK", async () => {
    const stop = createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
    const run = await executeTestPhase([stop], { "test-run": [createTestRun(true)] });
    // assert.ok(run.promptsByLabel["program:recordFailingTests"].includes(`"kind":"suite","hasPassed":true`));
    assert.ok(run.promptsByLabel["test-run"].includes(`kind ("suite")`));
    assert.ok(run.programs.includes("recordFailingTests"));
});

// Turned off: recordFailingTestsFile.test.ts checks that the start error is the note.
// test("test_a_suite_that_did_not_start_sends_its_start_error_as_the_note", async () => {
//     const stop = createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
//     const run = await executeTestPhase([stop], { "test-run": [createTestRun(false, [], "missing-module-x")] });
//     assert.ok(run.promptsByLabel["program:recordFailingTests"].includes(`"note":"missing-module-x"`));
// });

test("test_B_STOP_SAME_FULL_SUITE_FAILS_to_B_REPORT_CHANGES_TO_USER", async () => {
    const run = await executeTestPhase([createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS, createRedTests())]);
    assert.deepEqual(run.calls.slice(1), listTestPhaseCalls([]));
    assert.deepEqual([run.report.stopBlock, run.report.failingTests], [SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS, createRedTests()]);
});

test("test_B_FIX_CODE_OF_FAILING_TESTS_to_B_RERUN_FAILING_TESTS", async () => {
    const run = await executeTestPhase([createFixRecord(), createStopRecord()]);
    assert.deepEqual(run.calls.slice(1), listTestPhaseCalls(listFixCalls()));
    assert.ok(run.promptsByLabel["test-rerun"].includes("/repo/red.test.ts"));
});

test("test_B_STOP_NO_TEST_REPAIRED_to_B_REPORT_CHANGES_TO_USER", async () => {
    const run = await executeTestPhase([createFixRecord(), createStopRecord()]);
    assert.deepEqual([run.report.stopBlock, run.report.failingTests], [SketchBlock.B_STOP_NO_TEST_REPAIRED, createRedTests()]);
});

test("test_B_RERUN_FAILING_TESTS_to_Q_CODE_FIX_PASSED_CHECK", async () => {
    const passAgain = createRecordAnswer(SketchBlock.B_FAILING_TESTS_PASS_AGAIN);
    // const checks = [createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE), createProgramFailure("boom")];
    // const run = await executeTestPhase([createFixRecord(), passAgain], { "program:checkCodeChange": checks, "test-rerun": [createTestRun(true)] });
    // The rerun passes: the next box is a new debt scan, so the scan has an answer.
    const exit = createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    const run = await executeTestPhase([createFixRecord(), passAgain], { "program:startSketchLap": [exit, exit], "test-rerun": [createTestRun(true)] });
    // assert.ok(run.promptsByLabel["program:recordFailingTests"].includes(`"kind":"rerun","hasPassed":true,"failingTests":[]`));
    assert.ok(run.promptsByLabel["test-rerun"].includes(`kind ("rerun")`));
});

// Turned off: the suite does not run right after a rerun now. sketchLoopStopBoxes.workflow.test.ts checks the scan in between.
// test("test_B_FAILING_TESTS_PASS_AGAIN_to_B_RUN_FULL_TEST_SUITE", async () => {
//     const records = [createFixRecord(), createRecordAnswer(SketchBlock.B_FAILING_TESTS_PASS_AGAIN), createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS)];
//     const run = await executeTestPhase(records);
//     // The second code check answers "complete": the box ignores that and runs the suite.
//     assert.deepEqual(run.calls.slice(1), listTestPhaseCalls([...listFixCalls(), "test-run"]));
// });

test("test_a_failed_suite_with_no_test_name_gets_one_repair_agent", async () => {
    const nameless = createRecordAnswer(SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
    const checks = [{ ...createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE), testStepLines: ["python-command-x"] }];
    // const run = await executeTestPhase([nameless, createStopRecord()], { "program:checkCodeChange": checks, "test-run": [createTestRun(false, [], "missing-module-x")] });
    // The note comes from the record program.
    const run = await executeTestPhase([{ ...nameless, note: "missing-module-x" }, createStopRecord()], { "program:checkCodeChange": checks });
    assert.deepEqual(run.calls.slice(1), listTestPhaseCalls(["test-repair:suite", "test-rerun"]));
    assert.ok(run.promptsByLabel["test-repair:suite"].includes("missing-module-x"));
    // With no test name, the rerun runs the test step again.
    assert.ok(run.promptsByLabel["test-rerun"].includes("python-command-x"));
});

test("test_a_failing_test_with_no_file_runs_the_test_step_again", async () => {
    const noFile = createRecordAnswer(SketchBlock.B_FIX_CODE_OF_FAILING_TESTS, [{ file: "", name: "red" }]);
    const checks = [createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE, { testStepLines: ["python-command-x"] })];
    const run = await executeTestPhase([noFile, createStopRecord()], { "program:checkCodeChange": checks });
    assert.ok(run.promptsByLabel["test-rerun"].includes("python-command-x"));
});

// Turned off: the test names go to the record program in a file, not on the command line.
// test("test_a_quote_in_a_test_name_does_not_break_the_record_command", async () => {
//     const stop = createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
//     const run = await executeTestPhase([stop], { "test-run": [createTestRun(false, [{ file: "/repo/a.test.ts", name: "it's red" }])] });
//     assert.ok(run.promptsByLabel["program:recordFailingTests"].includes("it'\\''s red"));
// });

test("test_a_dead_test_agent_ends_the_run_with_no_report", async () => {
    const run = await executeTestPhase([], { "test-run": [null] });
    assert.equal(run.report.deadAgent, "test-run");
    assert.deepEqual(run.calls.slice(1), ["test-run", "program:closeTmuxFolders"]);
});
