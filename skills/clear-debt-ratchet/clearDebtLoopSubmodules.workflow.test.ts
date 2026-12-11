import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

test("test_the_test_step_prompt_holds_the_submodule_test_lines", async () => {
    const lap = createLap("done", { testStepLines: ["run-the-lib-tests"] });
    const run = await executeLoopWorkflow({ "program:startLap": [lap], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] });
    assert.ok(run.promptsByLabel["test-run"].includes("run-the-lib-tests"));
});

test("test_the_result_names_each_submodule_with_no_test_command", async () => {
    const lap = createLap("done", { submodulesWithoutTestCommand: ["lib"] });
    const run = await executeLoopWorkflow({ "program:startLap": [lap], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] });
    assert.deepEqual(run.report.submodulesWithoutTestCommand, ["lib"]);
});
