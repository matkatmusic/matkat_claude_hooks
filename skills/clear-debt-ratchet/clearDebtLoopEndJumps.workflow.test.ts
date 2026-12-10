// How the loop workflow ends: jumps back to a lap and the test note.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createFailingTest, createLap, createRecord, createTestJob, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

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
