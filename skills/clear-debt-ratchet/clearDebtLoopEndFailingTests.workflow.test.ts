// How the loop workflow ends: the test step and its failing tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createFailingTest, createLap, createRecord, createTestJob, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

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

// Out of use, user decision: each phase has its own lap limit, so the total lap count ends no loop.
// async function assertNineLapsAndOneJumpEndTheLoopWithLimit(): Promise<void> {
//     const answers = {
//         "program:startLap": [createLap("done", { lapCount: 9 }), createLap("done", { lapCount: 9 })],
//         "test-run": [{ hasPassed: false, failingTests: [createFailingTest("a")] }, { hasPassed: false, failingTests: [createFailingTest("b")] }],
//         "program:recordFailingTests": [createRecord(false, [createTestJob("a")]), createRecord(false, [createTestJob("b")])],
//         "program:checkLapLast": [createCheck()],
//     };
//     const run = await executeLoopWorkflow(answers);
//     assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:recordFailingTests", "test-repair:/repo/a.test.ts", "program:startLap", "test-run", "program:recordFailingTests", "test-repair:/repo/b.test.ts", "program:checkLapLast"]);
//     assert.equal(run.report.action, "limit");
//     assert.deepEqual(run.report.failingTestsOfLastTestRun, ["b"]);
// }
// test("test_nine_laps_and_one_jump_end_the_loop_with_limit", assertNineLapsAndOneJumpEndTheLoopWithLimit);
