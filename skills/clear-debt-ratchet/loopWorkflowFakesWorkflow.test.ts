#!/usr/bin/env bun
// No test, because the function calls code the script could not trace: - executeInParallel
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeFakeWorkflow } from "./loopWorkflowFakes.ts";
import { createTracker, getAnswersFolder } from "./loopWorkflowTestHelper.ts";

// async function assertWorkflowReturnsTheResultOfThePathAndRecordsTheCall(): Promise<void> {
//     // The results hold a value for one script path.
//     const tracker = createTracker();
//     // Run the workflow with that path.
//     const result = await executeFakeWorkflow(tracker, { "/repo/a.workflow.js": "value" }, { scriptPath: "/repo/a.workflow.js" });
//     // The value comes back and the call is recorded.
//     assert.equal(result, "value");
//     assert.deepEqual(tracker.calls, ["workflow:/repo/a.workflow.js"]);
// }

// async function assertWorkflowOfAnAnswerFileIsNotRecorded(): Promise<void> {
//     // The results hold a value for an answer file.
//     const tracker = createTracker();
//     const scriptPath = `${getAnswersFolder()}/2.workflow.js`;
//     // Run the workflow with the answer file path.
//     const result = await executeFakeWorkflow(tracker, { [scriptPath]: "answer" }, { scriptPath });
//     // The value comes back and no call is recorded.
//     assert.equal(result, "answer");
//     assert.deepEqual(tracker.calls, []);
// }

// async function assertWorkflowOfAnUnknownPathReturnsNothing(): Promise<void> {
//     // Run the workflow with a path that the results do not hold.
//     const result = await executeFakeWorkflow(createTracker(), {}, { scriptPath: "/repo/missing.workflow.js" });
//     // Nothing comes back.
//     assert.equal(result, undefined);
// }

// function main(): void {
//     test("test_workflow_returns_the_result_of_the_path_and_records_the_call", assertWorkflowReturnsTheResultOfThePathAndRecordsTheCall);
//     test("test_workflow_of_an_answer_file_is_not_recorded", assertWorkflowOfAnAnswerFileIsNotRecorded);
//     test("test_workflow_of_an_unknown_path_returns_nothing", assertWorkflowOfAnUnknownPathReturnsNothing);
// }

// if (import.meta.main) {
//     main();
// }
