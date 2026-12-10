// How the loop workflow ends: limit, test step, repair rounds and dead runner agents.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createFailingTest, createLap, createRecord, createTestJob, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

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

async function assertNewFailingTestsAreRepairedThenALapStarts(): Promise<void> {
    const failed = { hasPassed: false, failingTests: [createFailingTest("it's red")] };
    const answers = { "program:startLap": [createLap("done", { lapCount: 3 }), createLap("done", { lapCount: 3 })], "test-run": [failed, { hasPassed: true, failingTests: [] }], "program:recordFailingTests": [createRecord(false, [createTestJob("it's red")])], "program:checkLapLast": [createCheck()] };
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:recordFailingTests", "test-repair:/repo/it's red.test.ts", "program:startLap", "test-run", "program:checkLapLast"]);
    assert.deepEqual(run.report.failingTestsOfLastTestRun, []);
    // a quote in a test name does not break the shell command
    assert.ok(run.promptsByLabel["program:recordFailingTests"].includes(`it'\\''s red`));
}
test("test_new_failing_tests_are_repaired_then_a_lap_starts", assertNewFailingTestsAreRepairedThenALapStarts);

async function assertSameFailingTestsEndTheLoop(): Promise<void> {
    const answers = { "program:startLap": [createLap("stop")], "test-run": [{ hasPassed: false, failingTests: [createFailingTest("red")] }], "program:recordFailingTests": [createRecord(true, [createTestJob("red")])], "program:checkLapLast": [createCheck()] };
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:recordFailingTests", "program:checkLapLast"]);
    assert.deepEqual(run.report.failingTestsOfLastTestRun, ["red"]);
}
test("test_same_failing_tests_end_the_loop", assertSameFailingTestsEndTheLoop);

// Out of use: the test step repairs in parallel now. See clearDebtLoopTestRepair.workflow.test.ts.
// async function assertThreeFailingTestsAreRepairedOneAtATime(): Promise<void> {
//     const failingTests = ["a", "b", "c"];
//     const answers = { "program:startLap": [createLap("done"), createLap("done")], "test-run": [{ hasPassed: false, failingTests }, { hasPassed: true, failingTests: [] }], "program:recordFailingTests": [{ isSameAsLastRun: false, failingTests }], "program:checkLapLast": [createCheck()] };
//     const run = await executeLoopWorkflow(answers, {}, 2);
//     assert.deepEqual(run.calls.slice(3, 6), ["test-repair:a", "test-repair:b", "test-repair:c"]);
//     assert.equal(run.maxInFlight, 1);
// }
// test("test_three_failing_tests_are_repaired_one_at_a_time", assertThreeFailingTestsAreRepairedOneAtATime);

async function assertFailedSuiteWithNoTestNameGoesToTheLastStep(): Promise<void> {
    const answers = { "program:startLap": [createLap("done"), createLap("done")], "test-run": [{ hasPassed: false, failingTests: [createFailingTest("a")] }, { hasPassed: false, failingTests: [] }], "program:recordFailingTests": [createRecord(false, [createTestJob("a")])], "program:checkLapLast": [createCheck()] };
    const run = await executeLoopWorkflow(answers);
    // the second run has no name: no record, no repair
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:recordFailingTests", "test-repair:/repo/a.test.ts", "program:startLap", "test-run", "program:checkLapLast"]);
    assert.notEqual(run.report.reason, "");
    assert.deepEqual(run.report.failingTestsOfLastTestRun, []);
}
test("test_failed_suite_with_no_test_name_goes_to_the_last_step", assertFailedSuiteWithNoTestNameGoesToTheLastStep);

async function assertPassedSuiteWithFailingNamesIsAPass(): Promise<void> {
    const answers = { "program:startLap": [createLap("done")], "test-run": [{ hasPassed: true, failingTests: ["red"] }], "program:checkLapLast": [createCheck()] };
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:checkLapLast"]);
    assert.deepEqual(run.report.failingTestsOfLastTestRun, []);
}
test("test_passed_suite_with_failing_names_is_a_pass", assertPassedSuiteWithFailingNamesIsAPass);

async function assertNineLapsAndOneJumpEndTheLoopWithLimit(): Promise<void> {
    const answers = {
        "program:startLap": [createLap("done", { lapCount: 9 }), createLap("done", { lapCount: 9 })],
        "test-run": [{ hasPassed: false, failingTests: [createFailingTest("a")] }, { hasPassed: false, failingTests: [createFailingTest("b")] }],
        "program:recordFailingTests": [createRecord(false, [createTestJob("a")]), createRecord(false, [createTestJob("b")])],
        "program:checkLapLast": [createCheck()],
    };
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:recordFailingTests", "test-repair:/repo/a.test.ts", "program:startLap", "test-run", "program:recordFailingTests", "test-repair:/repo/b.test.ts", "program:checkLapLast"]);
    assert.equal(run.report.action, "limit");
    assert.deepEqual(run.report.failingTestsOfLastTestRun, ["b"]);
}
test("test_nine_laps_and_one_jump_end_the_loop_with_limit", assertNineLapsAndOneJumpEndTheLoopWithLimit);

// One red test run per name, each followed by a record that says the names are new.
function createRedRuns(...testNames: string[]): Record<string, unknown[]> {
    const answers: Record<string, unknown[]> = { "test-run": [], "program:recordFailingTests": [], "program:checkLapLast": [createCheck()] };
    for (const testName of testNames) {
        answers["test-run"].push({ hasPassed: false, failingTests: [createFailingTest(testName)] });
        answers["program:recordFailingTests"].push(createRecord(false, [createTestJob(testName)]));
    }
    return answers;
}

async function assertAJumpThatStartsALapIsNotCounted(): Promise<void> {
    const answers = createRedRuns("a", "b", "c");
    answers["program:startLap"] = [createLap("done", { lapCount: 8 }), createLap("fix", { lapCount: 9 }), createLap("done", { lapCount: 9 }), createLap("done", { lapCount: 9 })];
    answers["program:checkLap"] = [createCheck()];
    const run = await executeLoopWorkflow(answers);
    // the second red run is at lap 9 with count 0, so one more jump follows
    assert.equal(run.calls.at(-2), "test-repair:/repo/c.test.ts");
    assert.equal(run.report.action, "limit");
}
test("test_a_jump_that_starts_a_lap_is_not_counted", assertAJumpThatStartsALapIsNotCounted);

async function assertTwoJumpsThatStartNoLapAreBothCounted(): Promise<void> {
    const answers = createRedRuns("a", "b", "c");
    answers["program:startLap"] = [createLap("stop", { lapCount: 8 }), createLap("stop", { lapCount: 8 }), createLap("stop", { lapCount: 8 })];
    const run = await executeLoopWorkflow(answers);
    assert.equal(run.calls.at(-2), "test-repair:/repo/c.test.ts");
    assert.equal(run.report.action, "limit");
}
test("test_two_jumps_that_start_no_lap_are_both_counted", assertTwoJumpsThatStartNoLapAreBothCounted);

async function assertLimitAfterATestRunHasATestRun(): Promise<void> {
    const answers = createRedRuns("a");
    answers["program:startLap"] = [createLap("done"), createLap("limit")];
    const run = await executeLoopWorkflow(answers);
    assert.equal(run.report.hasNoTestRun, false);
}
test("test_limit_after_a_test_run_has_a_test_run", assertLimitAfterATestRunHasATestRun);

async function assertTheTestNoteIsInTheReport(): Promise<void> {
    const answers = { "program:startLap": [createLap("done")], "test-run": [{ hasPassed: true, failingTests: [], note: "no test script" }], "program:checkLapLast": [createCheck()] };
    const run = await executeLoopWorkflow(answers);
    assert.equal(run.report.testNote, "no test script");
}
test("test_the_test_note_is_in_the_report", assertTheTestNoteIsInTheReport);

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
