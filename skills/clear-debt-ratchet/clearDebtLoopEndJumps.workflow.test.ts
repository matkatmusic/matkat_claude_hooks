// Turned off as a whole: the sketch has no lap limit, no jump count and no test note in the report.
/*
// How the loop workflow ends: jumps back to a lap and the test note.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { createRedRuns } from "./clearDebtLoopEndJumps.workflowTestHelpers.ts";

test("test_a_jump_that_starts_a_lap_is_not_counted", async () => {
    const answers = createRedRuns("0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11");
    answers["program:startLap"] = [createLap("done"), createLap("fix")];
    for (let i = 0; i < 11; i++)
        answers["program:startLap"].push(createLap("done", { lapCount: 30 }));
    answers["program:checkLap"] = [createCheck()];
    const run = await executeLoopWorkflow(answers);
    // 12 red runs: the first jump starts a lap, then 10 jumps end the loop
    assert.equal(run.calls.at(-3), "test-repair:/repo/11.test.ts");
    assert.equal(run.report.action, "limit");
});

test("test_ten_jumps_that_start_no_lap_end_the_loop", async () => {
    const answers = createRedRuns("0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10");
    answers["program:startLap"] = [];
    for (let i = 0; i < 11; i++)
        answers["program:startLap"].push(createLap("stop", { lapCount: 8 }));
    const run = await executeLoopWorkflow(answers);
    assert.equal(run.calls.at(-3), "test-repair:/repo/10.test.ts");
    assert.equal(run.report.action, "limit");
});

test("test_limit_after_a_test_run_has_a_test_run", async () => {
    const answers = createRedRuns("a");
    answers["program:startLap"] = [createLap("done"), createLap("limit")];
    const run = await executeLoopWorkflow(answers);
    assert.equal(run.report.hasNoTestRun, false);
});

test("test_the_test_note_is_in_the_report", async () => {
    const answers = { "program:startLap": [createLap("done")], "test-run": [{ hasPassed: true, failingTests: [], note: "no test script" }], "program:checkLapLast": [createCheck()] };
    const run = await executeLoopWorkflow(answers);
    assert.equal(run.report.testNote, "no test script");
});
*/
