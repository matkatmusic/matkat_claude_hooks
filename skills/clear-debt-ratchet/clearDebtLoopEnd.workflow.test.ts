// How the loop workflow ends: dead runner agents.
import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { createCheck, createFailingTest, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
// import { assertDeadRunnerEndsTheWorkflow, createOpenProblemAnswers } from "./clearDebtLoopEnd.workflowTestHelpers.ts";
import { createFailingTest } from "./loopWorkflowTestHelper.ts";
import { assertDeadRunnerEndsTheWorkflow } from "./clearDebtLoopEnd.workflowTestHelpers.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createSketchLap, createSuiteAnswers, createTestRun } from "./sketchLoop.workflowTestHelpers.ts";

// Turned off: the sketch has no lap limit, no "left for you" lines and no check step with repair rounds.
// Tests: test_limit_skips_the_test_step, test_the_left_for_you_lines_of_a_check_are_counted,
// test_two_repair_rounds_then_the_workflow_ends, test_stop_by_open_problems_gives_action_and_reason,
// test_report_holds_the_open_problem_count_and_path, test_last_step_repairs_then_checks_again.
/*
test("test_limit_skips_the_test_step", async () => {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit", { reason: "ten", lapCount: 10 })], "program:checkLapLast": [createCheck()] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLapLast", "program:closeTmuxFolders"]);
    assert.equal(run.report.hasNoTestRun, true);
    assert.equal(run.report.lapCount, 10);
    assert.equal(run.report.reason, "ten");
});

test("test_the_left_for_you_lines_of_a_check_are_counted", async () => {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit")], "program:checkLapLast": [{ ...createCheck(), leftForYouCount: 2 }] });
    assert.equal(run.report.leftForYouCount, 2);
});

test("test_two_repair_rounds_then_the_workflow_ends", async () => {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("fix")], "program:checkLap": [createCheck("/a.ts"), createCheck("/a.ts"), createCheck("/a.ts")] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLap", "repair:/a.ts", "program:checkLap", "repair:/a.ts", "program:checkLap", "program:closeTmuxFolders"]);
    // the last check restored two files
    assert.equal(run.report.openProblemsCount, 1);
});

test("test_stop_by_open_problems_gives_action_and_reason", async () => {
    const run = await executeLoopWorkflow(createOpenProblemAnswers());
    // the action is stop, also when the lap action was another one
    assert.equal(run.report.action, "stop");
    // the reason names the repair rounds
    assert.ok(run.report.reason?.includes("2 repair rounds"), String(run.report.reason));
    // the total of the lap stays
    assert.equal(run.report.total, 3);
});

test("test_report_holds_the_open_problem_count_and_path", async () => {
    const run = await executeLoopWorkflow(createOpenProblemAnswers());
    // the count is of the last check
    assert.equal(run.report.openProblemsCount, 2);
    // the path is the answer file of that check: baseline, startLap and three checks make five calls
    assert.equal(run.report.openProblemsPath, "/repo/.claude_hooks/clear-debt-ratchet/answers/5.workflow.js");
});

test("test_last_step_repairs_then_checks_again", async () => {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit")], "program:checkLapLast": [createCheck("/a.ts"), createCheck()] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLapLast", "repair:/a.ts", "program:checkLapLast", "program:closeTmuxFolders"]);
});
*/

test("test_dead_clear_runner_ends_the_workflow", async () => {
    // await assertDeadRunnerEndsTheWorkflow("program:clearAnswers", { "program:clearAnswers": [null] });
    await assertDeadRunnerEndsTheWorkflow("program:start", { "program:clearAnswers": [null] });
});

test("test_dead_start_lap_runner_ends_the_workflow", async () => {
    // await assertDeadRunnerEndsTheWorkflow("program:startSketchLap", { "program:startSketchLap": [null] });
    await assertDeadRunnerEndsTheWorkflow("program:start", { "program:startSketchLap": [null] });
});

test("test_dead_code_check_runner_ends_the_workflow", async () => {
    // The test agent runs the code check, so a dead code check is a dead test agent.
    await assertDeadRunnerEndsTheWorkflow("test-run", { ...createSuiteAnswers(), "program:checkCodeChange": [null] });
});

test("test_dead_test_runner_ends_the_workflow", async () => {
    await assertDeadRunnerEndsTheWorkflow("test-run", { ...createSuiteAnswers(), "test-run": [null] });
});

test("test_dead_record_runner_ends_the_workflow", async () => {
    await assertDeadRunnerEndsTheWorkflow("test-run", {...createSuiteAnswers(), "test-run": [createTestRun(false, [createFailingTest("red")])], "program:recordFailingTests": [null] });
});

test("test_dead_rename_runner_ends_the_workflow", async () => {
    const lap = createSketchLap(SketchBlock.B_RENAME_FUNCTIONS, { renames: [{ path: "/a.ts", functionName: "alpha" }] });
    // await assertDeadRunnerEndsTheWorkflow("rename-run", { "program:startSketchLap": [lap], "name:alpha": [{ newName: "getAlpha" }], "rename-run": [null] });
    // await assertDeadRunnerEndsTheWorkflow("rename-run", { "program:startSketchLap": [lap], "name-picks": [{ picks: [{ path: "/a.ts", functionName: "alpha", newName: "getAlpha" }] }], "rename-run": [null] });
    await assertDeadRunnerEndsTheWorkflow("rename-run", { "program:startSketchLap": [lap], "names:/a.ts": [{ names: [{ path: "/a.ts", functionName: "alpha", newName: "getAlpha" }] }], "rename-run": [null] });
});

// Turned off: a test command that cannot start is now a failed suite. sketchLoopTestPhase.workflow.test.ts checks its start error.
// test("test_a_test_command_that_cannot_start_counts_as_no_test_run", async () => {
//     const startError = ".venv/bin/python: No module named pytest";
//     const run = await executeLoopWorkflow({ "program:startLap": [createLap("done")], "test-run": [{ hasPassed: false, failingTests: [], startError }], "program:checkLapLast": [createCheck()] });
//     // required: a runner that may leave the field out leaves it out
//     assert.ok(run.optionsByLabel["test-run"].schema!.required!.includes("startError"));
//     assert.equal(run.report.hasNoTestRun, true);
//     assert.ok(run.report.reason?.includes(startError), String(run.report.reason));
//     // one test step, no repair and no new lap
//     assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:checkLapLast", "program:closeTmuxFolders"]);
// });
