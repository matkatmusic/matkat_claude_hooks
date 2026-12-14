import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { formatRunnerCommand } from "./pythonTestCommandsTestHelpers.ts";
// import { mergeLapReport } from "./startLap.ts";
import { mergeLapReport } from "./checkCodeChange.ts";
import { createSubmoduleSource } from "./submoduleTestsTestHelpers.ts";

test("test_workflow_gives_the_python_command_to_the_test_runner", async () => {
    // a repo with one Python test file, and the startLap answer that the program builds for it
    const repo = createSubmoduleSource({ "test_a.py": "" });
    const lap = mergeLapReport(createLap("done"), [], repo, ["test_a.py"]);
    const run = await executeLoopWorkflow({ "program:startLap": [lap], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] });
    // the command is data, not prompt wording
    assert.ok(run.promptsByLabel["test-run"].includes(formatRunnerCommand(repo, "python3", ".")));
});
