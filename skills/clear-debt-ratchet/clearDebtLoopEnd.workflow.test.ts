// How the loop workflow ends: limit, repair rounds and dead runner agents.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createFailingTest, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

async function assertLimitSkipsTheTestStep(): Promise<void> {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit", { reason: "ten", lapCount: 10 })], "program:checkLapLast": [createCheck()] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLapLast"]);
    assert.equal(run.report.hasNoTestRun, true);
    assert.equal(run.report.lapCount, 10);
    assert.equal(run.report.reason, "ten");
}
test("test_limit_skips_the_test_step", assertLimitSkipsTheTestStep);

async function assertTwoRepairRoundsThenTheWorkflowEnds(): Promise<void> {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("fix")], "program:checkLap": [createCheck("/a.ts"), createCheck("/a.ts"), createCheck("/a.ts")] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLap", "repair:/a.ts", "program:checkLap", "repair:/a.ts", "program:checkLap"]);
    // assert.equal(run.report.openProblems.length, 1);
    assert.equal(run.report.openProblemsCount, 1);
}
test("test_two_repair_rounds_then_the_workflow_ends", assertTwoRepairRoundsThenTheWorkflowEnds);

// The last check still has problems after 2 repair rounds.
function createOpenProblemAnswers(): Record<string, unknown[]> {
    return { "program:startLap": [createLap("limit", { reason: "ten" })], "program:checkLapLast": [createCheck("/a.ts"), createCheck("/a.ts"), createCheck("/a.ts", "/b.ts")] };
}

async function assertStopByOpenProblemsGivesActionAndReason(): Promise<void> {
    const run = await executeLoopWorkflow(createOpenProblemAnswers());
    // the action is stop, also when the lap action was another one
    assert.equal(run.report.action, "stop");
    // the reason names the repair rounds
    assert.ok(run.report.reason?.includes("2 repair rounds"), String(run.report.reason));
    // the total of the lap stays
    assert.equal(run.report.total, 3);
}
test("test_stop_by_open_problems_gives_action_and_reason", assertStopByOpenProblemsGivesActionAndReason);

async function assertReportHoldsTheOpenProblemCountAndPath(): Promise<void> {
    const run = await executeLoopWorkflow(createOpenProblemAnswers());
    // the count is of the last check
    assert.equal(run.report.openProblemsCount, 2);
    // the path is the answer file of that check: baseline, startLap and three checks make five calls
    assert.equal(run.report.openProblemsPath, "/repo/.claude_hooks/clear-debt-ratchet/answers/5.workflow.js");
}
test("test_report_holds_the_open_problem_count_and_path", assertReportHoldsTheOpenProblemCountAndPath);

async function assertLastStepRepairsThenChecksAgain(): Promise<void> {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit")], "program:checkLapLast": [createCheck("/a.ts"), createCheck()] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLapLast", "repair:/a.ts", "program:checkLapLast"]);
}
test("test_last_step_repairs_then_checks_again", assertLastStepRepairsThenChecksAgain);

async function assertDeadRunnerEndsTheWorkflow(label: string, answers: Record<string, unknown[]>): Promise<void> {
    const run = await executeLoopWorkflow(answers);
    assert.equal(run.calls.at(-1), label);
    assert.equal(run.report.deadAgent, label);
}
test("test_dead_clear_runner_ends_the_workflow", assertDeadRunnerEndsTheWorkflow.bind(null, "program:clearAnswers", { "program:clearAnswers": [null] }));
test("test_dead_start_lap_runner_ends_the_workflow",assertDeadRunnerEndsTheWorkflow.bind(null, "program:startLap", { "program:startLap": [null] }));
test("test_dead_check_runner_ends_the_workflow", assertDeadRunnerEndsTheWorkflow.bind(null, "program:checkLap", { "program:startLap": [createLap("fix")], "program:checkLap": [null] }));
test("test_dead_test_runner_ends_the_workflow", assertDeadRunnerEndsTheWorkflow.bind(null, "test-run", { "program:startLap": [createLap("done")], "test-run": [null] }));
test("test_dead_record_runner_ends_the_workflow", assertDeadRunnerEndsTheWorkflow.bind(null, "program:recordFailingTests", { "program:startLap": [createLap("done")], "test-run": [{ hasPassed: false, failingTests: [createFailingTest("red")] }], "program:recordFailingTests": [null] }));
test("test_dead_rename_runner_ends_the_workflow", assertDeadRunnerEndsTheWorkflow.bind(null, "rename-run", { "program:startLap": [createLap("rename", { renames: [{ path: "/a.ts", functionName: "alpha" }] })], "name:alpha": [{ newName: "getAlpha" }], "rename-run": [null] }));
