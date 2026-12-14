// test-helpers
import { strict as assert } from "node:assert";
// import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

// The last check still has problems after 2 repair rounds.
export function createOpenProblemAnswers(): Record<string, unknown[]> {
    return { "program:startLap": [createLap("limit", { reason: "ten" })], "program:checkLapLast": [createCheck("/a.ts"), createCheck("/a.ts"), createCheck("/a.ts", "/b.ts")] };
}

export async function assertDeadRunnerEndsTheWorkflow(label: string, answers: Record<string, unknown[]>): Promise<void> {
    const run = await executeLoopWorkflow(answers);
    // // A failed clear runs no program. Every other end runs the close step after the dead runner.
    // const isClear = label === "program:clearAnswers";
    // const placeFromEnd = isClear ? -1 : -2;
    // Every end runs the close step after the dead runner.
    assert.equal(run.calls.at(-2), label);
    assert.equal(run.report.deadAgent, label);
}
