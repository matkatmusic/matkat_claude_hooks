#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { type CloseResult, createMixedProposals, createMixedResults, createProposal, executeWorkflow } from "./pruneSharedTasklist.workflowTestHelpers.ts";

test("the report's first line holds the right counts for 1 closed, 1 left-open and 1 failed result", async () => {
    // Setup: 4 pending tasks, 3 proposals, and one result of each kind.  Action: run the workflow.
    const workflowResult = await executeWorkflow(["11", "12", "13", "14"], createMixedProposals(), createMixedResults());
    // Verification: the first line holds every count.
    const firstLine = workflowResult.report.split("\n")[0];
    assert.equal(firstLine, "Pending before: 4. Proposed: 3. Closed: 1. Left open after check: 1. Failed: 1. Held out: 0.");
});

test("a closed task's line holds its id and finalReason", async () => {
    // Setup: the mixed run.  Action: run the workflow.
    const workflowResult = await executeWorkflow(["11", "12", "13", "14"], createMixedProposals(), createMixedResults());
    // Verification: the report holds the closed line, the left-open line and the failed line.
    const lines = workflowResult.report.split("\n");
    assert.equal(lines.includes("#11 closed: commit abc123 holds the work"), true);
    assert.equal(lines.includes("#12 left open: work is not replaced"), true);
    assert.equal(lines.includes("#13 failed: TaskUpdate missing"), true);
});

test("a held-out duplicate is reported as held out and is not sent to the Close phase", async () => {
    // Setup: task 21 is a duplicate of task 22, and both are proposed.
    const proposals = [createProposal("21", "DUPLICATE", "22"), createProposal("22", "ALREADY_DONE")];
    const closeResults: CloseResult[] = [{ id: "22", action: "closed", finalReason: "done" }];
    // Action: run the workflow.
    const workflowResult = await executeWorkflow(["21", "22"], proposals, closeResults);
    // Verification: task 21 is held out, the count is 1, and only task 22 is closed.
    const lines = workflowResult.report.split("\n");
    const heldOutLines: string[] = [];
    for (const line of lines) {
        const isHeldOutLineOfTask21 = line.startsWith("#21 held out: ");
        if (isHeldOutLineOfTask21)
            heldOutLines.push(line);
    }
    assert.equal(heldOutLines.length > 0, true);
    assert.equal(lines[0].endsWith("Held out: 1."), true);
    assert.deepEqual((workflowResult as unknown as { closePromptTaskIds: string[] }).closePromptTaskIds, ["22"]);
});

test("a run with no proposals returns a report whose counts are all zero except pending", async () => {
    // Setup: 3 pending tasks and no proposals.  Action: run the workflow.
    const workflowResult = await executeWorkflow(["1", "2", "3"], [], []);
    // Verification: the report is one line with zero counts.
    assert.equal(workflowResult.report, "Pending before: 3. Proposed: 0. Closed: 0. Left open after check: 0. Failed: 0. Held out: 0.");
});
