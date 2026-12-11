// No test, because the function calls code the script could not trace: - executeWorkflow
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createFilledWorkflow, createValues } from "./fixWorkflowTestHelper.ts";

// function assertEachFixFileGetsAPromptPathNextToIt(): void {
//     // Make the values for two fix files.
//     const values = createValues(["/a.ts", "/b.ts"], 3);
//     // Each job holds the source path and the prompt path of that file.
//     assert.deepEqual(values.fixJobs, [["/a.ts", "/a.ts.prompt.md"], ["/b.ts", "/b.ts.prompt.md"]]);
// }

// function assertNoFixFilesGiveNoFixJobs(): void {
//     // Make the values for an empty list of fix files.
//     const values = createValues([], 3);
//     // The job list is empty.
//     assert.deepEqual(values.fixJobs, []);
// }

// function assertTheMaxHelpersValueIsKept(): void {
//     // Make the values with a maximum of 7 helpers.
//     const values = createValues(["/a.ts"], 7);
//     // The same number comes back.
//     assert.equal(values.maxHelpers, 7);
// }

// function assertTheFilesPerAgentValueDefaultsToOne(): void {
//     // Make the values with no files per agent.
//     const values = createValues(["/a.ts"], 3);
//     // The default is one file for each agent.
//     assert.equal(values.filesPerAgent, 1);
// }

// function assertTheFilesPerAgentValueIsKept(): void {
//     // Make the values with 4 files per agent.
//     const values = createValues(["/a.ts"], 3, 4);
//     // The same number comes back.
//     assert.equal(values.filesPerAgent, 4);
// }

function assertTheFilledWorkflowHoldsTheFixJobs(): void {
    // Fill the workflow with one fix job.
    const filled = createFilledWorkflow(createValues(["/a.ts"], 3));
    // The job list sits in the script as a JSON value.
    assert.ok(filled.includes(`const fixJobs = [["/a.ts","/a.ts.prompt.md"]]`));
}

function assertTheFilledWorkflowHoldsTheMaxHelpersAndFilesPerAgent(): void {
    // Fill the workflow with 6 helpers and 2 files per agent.
    const filled = createFilledWorkflow(createValues(["/a.ts"], 6, 2));
    // Both numbers sit in the script.
    assert.ok(filled.includes("const maxHelpers = 6"));
    assert.ok(filled.includes("const filesPerAgent = 2"));
}

function assertTheFilledWorkflowHasNoPlaceholderLeft(): void {
    // Fill the workflow.
    const filled = createFilledWorkflow(createValues(["/a.ts"], 3));
    // No placeholder word stays in the script.
    assert.equal(/__[A-Z_]+__/.test(filled), false);
}

// test("test_each_fix_file_gets_a_prompt_path_next_to_it", assertEachFixFileGetsAPromptPathNextToIt);

// test("test_no_fix_files_give_no_fix_jobs", assertNoFixFilesGiveNoFixJobs);

// test("test_the_max_helpers_value_is_kept", assertTheMaxHelpersValueIsKept);

// test("test_the_files_per_agent_value_defaults_to_one", assertTheFilesPerAgentValueDefaultsToOne);

// test("test_the_files_per_agent_value_is_kept", assertTheFilesPerAgentValueIsKept);

test("test_the_filled_workflow_holds_the_fix_jobs", assertTheFilledWorkflowHoldsTheFixJobs);

test("test_the_filled_workflow_holds_the_max_helpers_and_files_per_agent", assertTheFilledWorkflowHoldsTheMaxHelpersAndFilesPerAgent);

test("test_the_filled_workflow_has_no_placeholder_left", assertTheFilledWorkflowHasNoPlaceholderLeft);
