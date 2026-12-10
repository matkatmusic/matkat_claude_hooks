#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";

async function waitForNothing(): Promise<void> {}

function getAsyncFunctionConstructor() {
    return Object.getPrototypeOf(waitForNothing).constructor;
}

interface Proposal {
    id: string;
    verdict: string;
    duplicateOfKeepId?: string;
    reason: string;
    evidence: string;
}

interface CloseResult {
    id: string;
    action: string;
    finalReason: string;
    note?: string;
}

function findCannedCloseResult(closeResults: CloseResult[], taskId: string): unknown {
    for (const closeResult of closeResults) {
        if (closeResult.id === taskId)
            return { proofSource: "stub", evidence: "stub", proposedReasonWasAccurate: true, fileStatusAfter: "completed", ...closeResult };
    }
    throw new Error(`no canned result for task ${taskId}`);
}

function createAgentStub(proposals: Proposal[], closeResults: CloseResult[], closePromptTaskIds: string[]): (prompt: string, options: { phase: string }) => Promise<unknown> {
    async function getAgentAnswer(prompt: string, options: { phase: string }): Promise<unknown> {
        if (options.phase === "Propose")
            return { proposals };
        const taskIdLine = prompt.split("\n")[0];
        const taskId = taskIdLine.slice(taskIdLine.lastIndexOf("TASK_ID: ") + "TASK_ID: ".length);
        closePromptTaskIds.push(taskId);
        return findCannedCloseResult(closeResults, taskId);
    }
    return getAgentAnswer;
}

async function executeThunksInOrder(thunks: (() => Promise<unknown>)[]): Promise<unknown[]> {
    const outputs: unknown[] = [];
    for (const thunk of thunks)
        outputs.push(await thunk());
    return outputs;
}

function logNothing(): void {}

async function executeWorkflow(taskIds: string[], proposals: Proposal[], closeResults: CloseResult[]): Promise<{ report: string; results: CloseResult[]; heldOut: { id: string; note: string }[] }> {
    const workflowText = readFileSync(join(import.meta.dirname, "pruneSharedTasklist.workflow.js"), "utf8");
    const workflowBody = workflowText.replace("export const meta", "const meta");
    const closePromptTaskIds: string[] = [];
    const agent = createAgentStub(proposals, closeResults, closePromptTaskIds);
    const AsyncFunction = getAsyncFunctionConstructor();
    const workflowFunction = new AsyncFunction("args", "agent", "parallel", "phase", "log", workflowBody);
    const args = { taskFolder: "/tasks", memoryFile: "/memory.md", transcriptFolder: "/chats", repoFolders: ["/repo"], closedBy: "task-list pruning 2026-01-02", taskIds };
    const workflowResult = await workflowFunction(args, agent, executeThunksInOrder, logNothing, logNothing);
    workflowResult.closePromptTaskIds = closePromptTaskIds;
    return workflowResult;
}

function createProposal(id: string, verdict: string, duplicateOfKeepId?: string): Proposal {
    return { id, verdict, duplicateOfKeepId, reason: `reason ${id}`, evidence: `evidence ${id}` };
}

function createMixedProposals(): Proposal[] {
    return [createProposal("11", "ALREADY_DONE"), createProposal("12", "NOT_NEEDED"), createProposal("13", "DUPLICATE", "99")];
}

function createMixedResults(): CloseResult[] {
    return [
        { id: "11", action: "closed", finalReason: "commit abc123 holds the work" },
        { id: "12", action: "left-open", finalReason: "work is not replaced", note: "" },
        { id: "13", action: "failed", finalReason: "", note: "TaskUpdate missing" },
    ];
}

async function assertFirstReportLineHoldsRightCounts(): Promise<void> {
    // Setup: 4 pending tasks, 3 proposals, and one result of each kind.  Action: run the workflow.
    const workflowResult = await executeWorkflow(["11", "12", "13", "14"], createMixedProposals(), createMixedResults());
    // Verification: the first line holds every count.
    const firstLine = workflowResult.report.split("\n")[0];
    assert.equal(firstLine, "Pending before: 4. Proposed: 3. Closed: 1. Left open after check: 1. Failed: 1. Held out: 0.");
}

async function assertClosedTaskLineHoldsIdAndFinalReason(): Promise<void> {
    // Setup: the mixed run.  Action: run the workflow.
    const workflowResult = await executeWorkflow(["11", "12", "13", "14"], createMixedProposals(), createMixedResults());
    // Verification: the report holds the closed line, the left-open line and the failed line.
    const lines = workflowResult.report.split("\n");
    assert.equal(lines.includes("#11 closed: commit abc123 holds the work"), true);
    assert.equal(lines.includes("#12 left open: work is not replaced"), true);
    assert.equal(lines.includes("#13 failed: TaskUpdate missing"), true);
}

async function assertHeldOutDuplicateIsNotSentToClosePhase(): Promise<void> {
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
}

async function assertRunWithNoProposalsReturnsAllZeroCounts(): Promise<void> {
    // Setup: 3 pending tasks and no proposals.  Action: run the workflow.
    const workflowResult = await executeWorkflow(["1", "2", "3"], [], []);
    // Verification: the report is one line with zero counts.
    assert.equal(workflowResult.report, "Pending before: 3. Proposed: 0. Closed: 0. Left open after check: 0. Failed: 0. Held out: 0.");
}

function main(): void {
    test("the report's first line holds the right counts for 1 closed, 1 left-open and 1 failed result", assertFirstReportLineHoldsRightCounts);
    test("a closed task's line holds its id and finalReason", assertClosedTaskLineHoldsIdAndFinalReason);
    test("a held-out duplicate is reported as held out and is not sent to the Close phase", assertHeldOutDuplicateIsNotSentToClosePhase);
    test("a run with no proposals returns a report whose counts are all zero except pending", assertRunWithNoProposalsReturnsAllZeroCounts);
}

if (import.meta.main) {
    main();
}
