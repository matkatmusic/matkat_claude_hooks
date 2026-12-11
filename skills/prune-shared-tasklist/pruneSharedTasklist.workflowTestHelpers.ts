// test-helpers
import { readFileSync } from "node:fs";
import { join } from "node:path";

async function waitForNothing(): Promise<void> {}

function getAsyncFunctionConstructor() {
    return Object.getPrototypeOf(waitForNothing).constructor;
}

export interface Proposal {
    id: string;
    verdict: string;
    duplicateOfKeepId?: string;
    reason: string;
    evidence: string;
}

export interface CloseResult {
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

export async function executeWorkflow(taskIds: string[], proposals: Proposal[], closeResults: CloseResult[]): Promise<{ report: string; results: CloseResult[]; heldOut: { id: string; note: string }[] }> {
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

export function createProposal(id: string, verdict: string, duplicateOfKeepId?: string): Proposal {
    return { id, verdict, duplicateOfKeepId, reason: `reason ${id}`, evidence: `evidence ${id}` };
}

export function createMixedProposals(): Proposal[] {
    return [createProposal("11", "ALREADY_DONE"), createProposal("12", "NOT_NEEDED"), createProposal("13", "DUPLICATE", "99")];
}

export function createMixedResults(): CloseResult[] {
    return [
        { id: "11", action: "closed", finalReason: "commit abc123 holds the work" },
        { id: "12", action: "left-open", finalReason: "work is not replaced", note: "" },
        { id: "13", action: "failed", finalReason: "", note: "TaskUpdate missing" },
    ];
}
