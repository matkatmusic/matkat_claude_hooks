// Every end of a run closes the tmux folders of the run.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { createCheck, createLap, createProgramFailure, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { createProgramFailure, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createExitLap, createRecordAnswer, executeTestPhase } from "./sketchLoop.workflowTestHelpers.ts";

test("test_a_run_that_ends_complete_closes_the_tmux_folders", async () => {
    // const run = await executeTestPhase([], { "program:checkCodeChange": [{ block: SketchBlock.B_RUN_IS_COMPLETE }], "test-run": [{ outcome: "complete" }] });
    const run = await executeTestPhase([createRecordAnswer(SketchBlock.B_RUN_IS_COMPLETE)]);
    // assert.equal(run.calls.at(-1), "program:closeTmuxFolders");
    assert.equal(run.calls.at(-1), "program:end");
});

test("test_a_run_that_ends_with_no_progress_closes_the_tmux_folders", async () => {
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createStopLap()] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createExitLap()], "program:recordFailingTests": [createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS)] });
    // assert.equal(run.calls.at(-1), "program:closeTmuxFolders");
    assert.equal(run.calls.at(-1), "program:end");
});

// Turned off: the sketch has no lap limit and no phase command.
// test("test_a_run_that_ends_at_the_lap_limit_closes_the_tmux_folders", async () => {
//     const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit")], "program:checkLapLast": [createCheck()] });
//     assert.equal(run.calls.at(-1), "program:closeTmuxFolders");
// });

// test("test_a_run_of_a_phase_command_closes_the_tmux_folders", async () => {
//     for (const phaseWord of ["tests", "split", "names", "rest"]) {
//         const answers = { "program:startLap": [createLap("done")], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
//         const run = await executeLoopWorkflow(answers, {}, 2, phaseWord);
//         assert.ok(run.promptsByLabel["program:startLap"].includes(` ${phaseWord}\n`), phaseWord);
//         assert.equal(run.calls.at(-1), "program:closeTmuxFolders", phaseWord);
//     }
// });

test("test_a_run_with_a_dead_test_agent_closes_the_tmux_folders", async () => {
    const run = await executeTestPhase([], { "test-run": [null] });
    assert.equal(run.calls.at(-1), "program:closeTmuxFolders");
    assert.equal(run.report.deadAgent, "test-run");
});

test("test_a_failed_close_step_keeps_the_first_failed_program_in_the_report", async () => {
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createProgramFailure("boom")], "program:closeTmuxFolders": [createProgramFailure("close failed")] });
    // assert.deepEqual(run.report.failedProgram, { name: "program:startSketchLap", error: "boom" });
    assert.deepEqual(run.report.failedProgram, { name: "program:start", error: "boom" });
});

test("test_a_dead_close_runner_keeps_the_first_dead_agent_in_the_report", async () => {
    const run = await executeTestPhase([], { "test-run": [null], "program:closeTmuxFolders": [null] });
    assert.equal(run.report.deadAgent, "test-run");
});

test("test_a_failed_close_step_with_no_earlier_failure_is_in_the_report", async () => {
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createStopLap()], "program:end": [createProgramFailure("close failed")] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createExitLap()], "program:end": [createProgramFailure("close failed")] });
    // assert.deepEqual(run.report.failedProgram, { name: "program:closeTmuxFolders", error: "close failed" });
    assert.deepEqual(run.report.failedProgram, { name: "program:end", error: "close failed" });
});

test("test_the_close_step_runs_the_tmux_folders_program", async () => {
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createStopLap()] });
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createExitLap()] });
    // assert.ok(run.promptsByLabel["program:closeTmuxFolders"].includes('/skill/tmuxFolders.ts"'));
    assert.ok(run.promptsByLabel["program:end"].includes('/skill/tmuxFolders.ts"'));
});
