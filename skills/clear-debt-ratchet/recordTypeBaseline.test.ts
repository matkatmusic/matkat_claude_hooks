// recordTypeBaseline.ts has no function to test: it only runs the main program when started as a script.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

test("test_workflow_counts_the_baseline_left_for_you_lines", async () => {
    // a baseline answer with one left for you line, and a run that ends at once
    const baseline = { typeErrorsBeforeRunCount: 0, leftForYouCount: 1 };
    const run = await executeLoopWorkflow({ "program:recordTypeBaseline": [baseline], "program:startLap": [createLap("done")], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] });
    assert.equal(run.report.leftForYouCount, 1);
});
