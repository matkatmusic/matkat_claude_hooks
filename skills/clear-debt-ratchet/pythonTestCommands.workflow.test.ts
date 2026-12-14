import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { createLap } from "./loopWorkflowTestHelper.ts";
import { formatRunnerCommand } from "./pythonTestCommandsTestHelpers.ts";
// import { mergeLapReport } from "./startLap.ts";
import { mergeLapReport } from "./checkCodeChange.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createCodeChange, createRecordAnswer, createTestRun, executeTestPhase } from "./sketchLoop.workflowTestHelpers.ts";
import { createSubmoduleSource } from "./submoduleTestsTestHelpers.ts";

test("test_workflow_gives_the_python_command_to_the_test_runner", async () => {
    // a repo with one Python test file, and the test step lines that the program builds for it
    const repo = createSubmoduleSource({ "test_a.py": "" });
    const { testStepLines } = mergeLapReport(createLap("done"), repo, ["test_a.py"]);
    const checks = [createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE, { testStepLines })];
    const run = await executeTestPhase([createRecordAnswer(SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS)], { "program:checkCodeChange": checks, "test-run": [createTestRun(true)] });
    // the command is data, not prompt wording
    // assert.ok(run.promptsByLabel["test-run"].includes(formatRunnerCommand(repo, "python3", ".")));
    // The command is in the answer file of the code check, and the agent reads it there.
    assert.ok((testStepLines as string[]).join("\n").includes(formatRunnerCommand(repo, "python3", ".")));
    assert.ok(run.promptsByLabel["test-run"].includes("testStepLines"));
});
