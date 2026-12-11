// test-helpers
import { strict as assert } from "node:assert";
import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

export function createEndAnswers(firstLap: Record<string, unknown>): Record<string, unknown[]> {
    return { "program:startLap": [firstLap, createLap("done")], "program:checkLap": [createCheck()], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
}

export function listEndCalls(): string[] {
    return ["program:checkLap", "program:startLap", "test-run", "program:checkLapLast", "program:closeTmuxFolders"];
}

export async function assertNamelessEntryStillReachesTheRenameRun(pickAnswer: unknown): Promise<void> {
    const answers = createEndAnswers(createLap("rename", { renames: [{ path: "/a.ts", functionName: "alpha" }] }));
    answers["name:alpha"] = [pickAnswer];
    answers["rename-run"] = [{ failedRenames: [] }];
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "name:alpha", "rename-run", ...listEndCalls()]);
    assert.ok(run.promptsByLabel["rename-run"].includes("'/a.ts' 'alpha'"));
    assert.deepEqual(run.report.filesWithoutReport, []);
}
