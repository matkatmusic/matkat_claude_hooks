import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createBatch, executeValueWorkflow } from "./exportedValueWorkflowTestHelper.ts";

// function assertEachSourceGetsAPromptPathNextToIt(): void {
//     // Action: make a batch of two sources.
//     const batch = createBatch(["/a.ts", "/b.ts"]);
//     // Verification: each job holds the source path and its prompt path.
//     assert.deepEqual(batch, [["/a.ts", "/a.ts.prompt.md"], ["/b.ts", "/b.ts.prompt.md"]]);
// }

async function assertNoBatchesStartNoAgent(): Promise<void> {
    // Action: run the workflow with no batches.
    const run = await executeValueWorkflow([], 3);
    // Verification: no agent ran.
    assert.deepEqual(run.events, []);
}

// test("test_each_source_gets_a_prompt_path_next_to_it", assertEachSourceGetsAPromptPathNextToIt);

test("test_no_batches_start_no_agent", assertNoBatchesStartNoAgent);
