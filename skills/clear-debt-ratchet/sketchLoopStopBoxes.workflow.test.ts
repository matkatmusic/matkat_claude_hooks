// The four ends of the run and the scans after the test phase, run with fake agents.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeLoopWorkflow, type LoopRun } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createFixRecord, createRecordAnswer, createRedTests, createSketchLap } from "./sketchLoop.workflowTestHelpers.ts";

const B_STOP_DEBT_IS_STUCK = SketchBlock.B_STOP_DEBT_IS_STUCK;

function createCodeChanges(): Record<string, unknown>[] {
    const checks: Record<string, unknown>[] = [];
    for (let checkNumber = 0; checkNumber < 5; checkNumber++)
        checks.push({ testStepLines: [], submodulesWithoutTestCommand: [] });
    return checks;
}

// The first scan gives the exit box. The records drive the suite runs and the reruns.
function executeRecords(records: unknown[], laps: unknown[] = [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)]): Promise<LoopRun> {
    return executeLoopWorkflow({ "program:startSketchLap": laps, "program:checkCodeChange": createCodeChanges(), "program:recordFailingTests": records });
}

function countCalls(run: LoopRun, label: string): number {
    let callCount = 0;
    for (const call of run.calls) {
        if (call === label)
            callCount = callCount + 1;
    }
    return callCount;
}

test("test_B_RUN_IS_COMPLETE_ends_the_run_with_the_suite_run_marked", async () => {
    // The exit box runs the full suite. The record program says that the run is complete.
    const run = await executeRecords([createRecordAnswer(SketchBlock.B_RUN_IS_COMPLETE)]);
    assert.deepEqual(run.calls.slice(1), ["test-run", "program:end"]);
    assert.equal(run.report.stopBlock, SketchBlock.B_RUN_IS_COMPLETE);
    assert.equal(run.report.hasSuiteRun, true);
});

test("test_B_STOP_DEBT_IS_STUCK_ends_the_run_with_the_suite_run_marked", async () => {
    const run = await executeRecords([createRecordAnswer(B_STOP_DEBT_IS_STUCK)]);
    assert.deepEqual(run.calls.slice(1), ["test-run", "program:end"]);
    assert.equal(run.report.stopBlock, B_STOP_DEBT_IS_STUCK);
    assert.equal(run.report.hasSuiteRun, true);
});

test("test_B_STOP_SAME_FULL_SUITE_FAILS_ends_the_run_with_the_suite_run_marked", async () => {
    const run = await executeRecords([createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS, createRedTests())]);
    assert.deepEqual(run.calls.slice(1), ["test-run", "program:end"]);
    assert.equal(run.report.stopBlock, SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
    assert.equal(run.report.hasSuiteRun, true);
});

test("test_B_STOP_NO_TEST_REPAIRED_ends_the_run_with_the_suite_run_not_marked", async () => {
    // A test repair changes code after the suite, so the tests did not run on the latest code.
    const run = await executeRecords([createFixRecord(), createRecordAnswer(SketchBlock.B_STOP_NO_TEST_REPAIRED, createRedTests())]);
    assert.deepEqual(run.calls.slice(1), ["test-run", "test-repair:/repo/red.test.ts", "test-rerun", "program:end"]);
    assert.equal(run.report.stopBlock, SketchBlock.B_STOP_NO_TEST_REPAIRED);
    assert.equal(run.report.hasSuiteRun, false);
});

test("test_repaired_tests_go_to_a_debt_scan_before_the_next_suite_run", async () => {
    // The rerun passes. A new scan runs. Its answer is the second lap, not the stored answer of the first.
    const secondLap = createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP, { debtCounts: { secondScan: 1 } });
    const laps = [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP), secondLap];
    const records = [createFixRecord(), createRecordAnswer(SketchBlock.B_FAILING_TESTS_PASS_AGAIN), createRecordAnswer(SketchBlock.B_RUN_IS_COMPLETE)];
    const run = await executeRecords(records, laps);
    assert.deepEqual(run.calls.slice(1), ["test-run", "test-repair:/repo/red.test.ts", "test-rerun", "program:startSketchLap", "test-run", "program:end"]);
    assert.deepEqual(run.report.debtCounts, { secondScan: 1 });
    assert.equal(run.report.hasSuiteRun, true);
});

test("test_a_passing_suite_with_stuck_debt_goes_to_a_debt_scan_one_time", async () => {
    const secondLap = createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP, { debtCounts: { retryScan: 1 } });
    const laps = [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP), secondLap];
    const records = [createRecordAnswer(SketchBlock.B_RETRY_STUCK_ITEMS), createRecordAnswer(B_STOP_DEBT_IS_STUCK)];
    const run = await executeRecords(records, laps);
    assert.deepEqual(run.calls.slice(1), ["test-run", "program:startSketchLap", "test-run", "program:end"]);
    assert.equal(countCalls(run, "program:startSketchLap"), 1);
    assert.deepEqual(run.report.debtCounts, { retryScan: 1 });
    assert.equal(run.report.stopBlock, B_STOP_DEBT_IS_STUCK);
});

test("test_a_first_scan_with_no_debt_still_runs_the_full_suite", async () => {
    const run = await executeRecords([createRecordAnswer(SketchBlock.B_RUN_IS_COMPLETE)]);
    assert.ok(run.programs.includes("recordFailingTests"));
    assert.equal(run.promptsByLabel["test-run"].includes("set outcome to complete"), false);
});

test("test_an_unknown_box_after_the_suite_stops_the_loop_with_an_error", async () => {
    // await assert.rejects(executeRecords([createRecordAnswer(SketchBlock.B_STOP_NO_DEBT_REMOVED)]), /no branch for the box B_STOP_NO_DEBT_REMOVED/);
    await assert.rejects(executeRecords([createRecordAnswer(SketchBlock.B_RENAME_FILES)]), /no branch for the box B_RENAME_FILES/);
});
