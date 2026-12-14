import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createBatch, executeValueWorkflow } from "./exportedValueWorkflowTestHelper.ts";

test("test_two_batches_run_one_after_the_other", async () => {
    // Setup: 2 batches of 2 jobs, with more helpers than all jobs.
    const batches = [createBatch(["/a1.ts", "/a2.ts"]), createBatch(["/b1.ts", "/b2.ts"])];
    // Action: run the workflow.
    const run = await executeValueWorkflow(batches, 5);
    // Verification: the first batch ends before the second batch starts.
    assert.deepEqual(run.events.slice(0, 4), ["start /a1.ts", "start /a2.ts", "end /a1.ts", "end /a2.ts"]);
    assert.deepEqual(run.events.slice(4), ["start /b1.ts", "start /b2.ts", "end /b1.ts", "end /b2.ts"]);
    // assert.deepEqual(run.result, { fixedSourceCount: 4, sourcesWithoutReport: [], leftForYouLines: [] });
    assert.deepEqual(run.result, { fixedSourceCount: 4, sourcesWithoutReport: [] });
});

// The workflow reads no "left for you" line now.
// test("test_the_result_holds_the_left_for_you_lines_of_the_helpers", async () => {
//     // Setup: the helper writes one such line.  Action: run the workflow.
//     const run = await executeValueWorkflow([createBatch(["/a.ts"])], 1, [], "done\nleft for you: /a.ts: reason");
//     assert.deepEqual(run.result.leftForYouLines, ["left for you: /a.ts: reason"]);
// });

test("test_only_the_last_value_job_gets_the_scan_lines", async () => {
    const batches = [createBatch(["/a1.ts", "/a2.ts"]), createBatch(["/b1.ts", "/b2.ts"])];
    const run = await executeValueWorkflow(batches, 5, [], "done", { scanLines: ["scan-line-x"], scanSchema: {} });
    assert.equal(run.prompts.join("\n").split("scan-line-x").length - 1, 1);
    assert.equal(run.events.at(-2), "start /b2.ts");
    assert.ok(run.prompts.at(-1)!.includes("scan-line-x"));
    assert.equal(run.result.fixedSourceCount, 4);
});

test("test_jobs_of_one_batch_never_pass_max_helpers", async () => {
    // Setup: one batch of 5 jobs and 2 helpers.
    const batches = [createBatch(["/a1.ts", "/a2.ts", "/a3.ts", "/a4.ts", "/a5.ts"])];
    // Action: run the workflow.
    const run = await executeValueWorkflow(batches, 2);
    // Verification: 2 agents ran at the same time, never more, and each job ran.
    assert.equal(run.maxInFlight, 2);
    assert.equal(run.result.fixedSourceCount, 5);
});

test("test_job_without_report_is_listed", async () => {
    // Setup: the agent of the second job gives no report.
    const batches = [createBatch(["/a1.ts"]), createBatch(["/b1.ts"])];
    // Action: run the workflow.
    const run = await executeValueWorkflow(batches, 2, ["/b1.ts"]);
    // Verification: only that source is listed, and it does not count as fixed.
    // assert.deepEqual(run.result, { fixedSourceCount: 1, sourcesWithoutReport: ["/b1.ts"], leftForYouLines: [] });
    assert.deepEqual(run.result, { fixedSourceCount: 1, sourcesWithoutReport: ["/b1.ts"] });
});

test("test_agent_gets_the_prompt_path_of_its_job", async () => {
    // Setup: one job whose path holds a space.
    const batches = [createBatch(["/a b.ts"])];
    // Action: run the workflow.
    const run = await executeValueWorkflow(batches, 1);
    // Verification: the one-line agent message gives the quoted prompt path to the skill.
    // assert.ok(run.prompts[0].includes(`/read-file "/a b.ts.prompt.md"`));
    assert.ok(run.prompts[0].includes(`"/a b.ts.prompt.md"`));
    assert.ok(run.prompts[0].includes("offset"));
    assert.equal(run.prompts[0].includes("read-file"), false);
    assert.deepEqual(run.agentTypes, ["matkat-hooks:code-fixer"]);
    assert.equal(run.prompts[0].includes("\n"), false);
});
