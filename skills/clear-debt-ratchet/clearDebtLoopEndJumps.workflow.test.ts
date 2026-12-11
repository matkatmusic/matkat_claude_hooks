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

test("test_a_jump_that_starts_a_lap_is_not_counted", async () => {
    const answers = createRedRuns("0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11");
    answers["program:startLap"] = [createLap("done"), createLap("fix")];
    for (let i = 0; i < 11; i++)
        answers["program:startLap"].push(createLap("done", { lapCount: 30 }));
    answers["program:checkLap"] = [createCheck()];
    const run = await executeLoopWorkflow(answers);
    // 12 red runs: the first jump starts a lap, so the 10 jumps with no new lap end at the 12th run
    assert.equal(run.calls.at(-2), "test-repair:/repo/11.test.ts");
    assert.equal(run.report.action, "limit");
});

test("test_ten_jumps_that_start_no_lap_end_the_loop", async () => {
    const answers = createRedRuns("0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10");
    answers["program:startLap"] = [];
    for (let i = 0; i < 11; i++)
        answers["program:startLap"].push(createLap("stop", { lapCount: 8 }));
    const run = await executeLoopWorkflow(answers);
    assert.equal(run.calls.at(-2), "test-repair:/repo/10.test.ts");
    assert.equal(run.report.action, "limit");
});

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
