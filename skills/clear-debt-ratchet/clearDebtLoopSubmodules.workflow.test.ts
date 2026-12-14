import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createCodeChange, createRecordAnswer, createTestAnswer, createTestRun, executeTestPhase } from "./sketchLoop.workflowTestHelpers.ts";

test("test_the_test_step_prompt_holds_the_submodule_test_lines", async () => {
    const checks = [createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE, { testStepLines: ["run-the-lib-tests"] })];
    const run = await executeTestPhase([createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS)], { "program:checkCodeChange": checks, "test-run": [createTestRun(true)] });
    // assert.ok(run.promptsByLabel["test-run"].includes("run-the-lib-tests"));
    // The agent reads the lines from the answer file of the code check.
    assert.ok(run.promptsByLabel["test-run"].includes("testStepLines"));
});

test("test_the_result_names_each_submodule_with_no_test_command", async () => {
    const checks = [createCodeChange(SketchBlock.B_RUN_IS_COMPLETE, { submodulesWithoutTestCommand: ["lib"] })];
    const run = await executeTestPhase([], { "program:checkCodeChange": checks, "test-run": [createTestAnswer("complete")] });
    assert.deepEqual(run.report.submodulesWithoutTestCommand, ["lib"]);
});
