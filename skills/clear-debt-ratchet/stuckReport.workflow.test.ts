// The final report of the loop: the stuck items, the stuck places and whether the test suite ran.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createCodeChange, createRecordAnswer, createSketchLap, createTestAnswer, createTestRun, executeFixLap, executeTestPhase } from "./sketchLoop.workflowTestHelpers.ts";

test("test_the_report_names_the_stuck_items_of_the_stop_lap", async () => {
    const stuckItems = ["longFile: /repo/a.css: longer than the limit, 206 lines"];
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED, { stuckItems })] });
    assert.deepEqual(run.report.stuckItems, stuckItems);
});

test("test_a_later_lap_with_no_stuck_item_empties_the_list", async () => {
    const lap = createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { stuckItems: ["other: /repo/a.ts: long comment"] });
    const run = await executeFixLap(lap);
    assert.deepEqual(run.report.stuckItems, []);
});

test("test_the_place_repair_keeps_the_stuck_places_in_the_report", async () => {
    const lap = createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { openPlaces: ["b.txt:2: two"], stuckPlaces: ["a.txt:1: one"] });
    const run = await executeFixLap(lap, { "rename-leftovers": [{ unrepairedNumbers: [], foundPlaces: [] }] });
    assert.deepEqual(run.report.unrepairedPlaces, ["a.txt:1: one"]);
});

test("test_a_stop_in_the_debt_loop_says_that_no_test_suite_ran", async () => {
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED)] });
    assert.equal(run.report.hasSuiteRun, false);
});

test("test_a_run_with_no_code_change_says_that_no_test_suite_ran", async () => {
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)], "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_IS_COMPLETE)] });
    assert.equal(run.report.hasSuiteRun, false);
});

test("test_a_run_of_the_test_suite_is_in_the_report", async () => {
    const stop = createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
    const run = await executeTestPhase([stop], { "test-run": [createTestRun(true)] });
    assert.equal(run.report.hasSuiteRun, true);
});

test("test_a_fix_box_after_the_suite_says_that_the_suite_did_not_run_on_the_latest_code", async () => {
    // the suite passes and the run goes back to the debt loop
    const record = createRecordAnswer(SketchBlock.B_DEBT_FIXING_LOOP_START);
    // a fix box changes code, then the run stops
    const laps = [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP), createSketchLap(SketchBlock.B_FIX_OTHER_DEBT), createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED)];
    const run = await executeTestPhase([record], { "program:startSketchLap": laps, "test-run": [createTestRun(true)] });
    assert.equal(run.report.hasSuiteRun, false);
});

test("test_a_run_that_is_complete_after_a_passed_suite_says_that_the_suite_ran", async () => {
    const record = createRecordAnswer(SketchBlock.B_REMEMBER_TEST_SUITE_RESULT);
    const laps = [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP), createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)];
    const run = await executeTestPhase([record], { "program:startSketchLap": laps, "test-run": [createTestRun(true), createTestAnswer("complete")] });
    assert.equal(run.report.stopBlock, SketchBlock.B_RUN_IS_COMPLETE);
    assert.equal(run.report.hasSuiteRun, true);
});
