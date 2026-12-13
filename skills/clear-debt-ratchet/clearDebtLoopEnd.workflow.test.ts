// How the loop workflow ends: limit, repair rounds and dead runner agents.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createFailingTest, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { assertDeadRunnerEndsTheWorkflow, createOpenProblemAnswers } from "./clearDebtLoopEnd.workflowTestHelpers.ts";

test("test_limit_skips_the_test_step", async () => {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit", { reason: "ten", lapCount: 10 })], "program:checkLapLast": [createCheck()] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLapLast", "program:closeTmuxFolders"]);
    assert.equal(run.report.hasNoTestRun, true);
    assert.equal(run.report.lapCount, 10);
    assert.equal(run.report.reason, "ten");
});

test("test_the_left_for_you_lines_of_a_check_are_counted", async () => {
    // the last check restored two files
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit")], "program:checkLapLast": [{ ...createCheck(), leftForYouCount: 2 }] });
    assert.equal(run.report.leftForYouCount, 2);
});

test("test_two_repair_rounds_then_the_workflow_ends", async () => {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("fix")], "program:checkLap": [createCheck("/a.ts"), createCheck("/a.ts"), createCheck("/a.ts")] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLap", "repair:/a.ts", "program:checkLap", "repair:/a.ts", "program:checkLap", "program:closeTmuxFolders"]);
    // assert.equal(run.report.openProblems.length, 1);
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

test("test_dead_clear_runner_ends_the_workflow", async () => {
    await assertDeadRunnerEndsTheWorkflow("program:clearAnswers", { "program:clearAnswers": [null] });
});
test("test_dead_start_lap_runner_ends_the_workflow", async () => {
    await assertDeadRunnerEndsTheWorkflow("program:startLap", { "program:startLap": [null] });
});
test("test_dead_check_runner_ends_the_workflow", async () => {
    await assertDeadRunnerEndsTheWorkflow("program:checkLap", { "program:startLap": [createLap("fix")], "program:checkLap": [null] });
});
test("test_dead_test_runner_ends_the_workflow", async () => {
    await assertDeadRunnerEndsTheWorkflow("test-run", { "program:startLap": [createLap("done")], "test-run": [null] });
});
test("test_dead_record_runner_ends_the_workflow", async () => {
    await assertDeadRunnerEndsTheWorkflow("program:recordFailingTests", { "program:startLap": [createLap("done")], "test-run": [{ hasPassed: false, failingTests: [createFailingTest("red")] }], "program:recordFailingTests": [null] });
});
test("test_dead_rename_runner_ends_the_workflow", async () => {
    await assertDeadRunnerEndsTheWorkflow("rename-run", { "program:startLap": [createLap("rename", { renames: [{ path: "/a.ts", functionName: "alpha" }] })], "name:alpha": [{ newName: "getAlpha" }], "rename-run": [null] });
});

test("test_a_test_command_that_cannot_start_counts_as_no_test_run", async () => {
    const startError = ".venv/bin/python: No module named pytest";
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("done")], "test-run": [{ hasPassed: false, failingTests: [], startError }], "program:checkLapLast": [createCheck()] });
    // required: a runner that may leave the field out leaves it out
    assert.ok(run.optionsByLabel["test-run"].schema!.required!.includes("startError"));
    assert.equal(run.report.hasNoTestRun, true);
    assert.ok(run.report.reason?.includes(startError), String(run.report.reason));
    // one test step, no repair and no new lap
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:checkLapLast", "program:closeTmuxFolders"]);
});
