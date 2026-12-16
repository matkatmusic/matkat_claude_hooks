// test-helpers The answers and the calls of one box of the sketch loop.
import { strict as assert } from "node:assert";
// import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createCodeChange, createSketchLap } from "./sketchLoop.workflowTestHelpers.ts";

// One lap with the given box, then the exit box and a code check that ends the run.
export function createEndAnswers(firstLap: Record<string, unknown>): Record<string, unknown[]> {
    // return { "program:startLap": [firstLap, createLap("done")], "program:checkLap": [createCheck()], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
    return { "program:startSketchLap": [firstLap, createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)], "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_IS_COMPLETE)] };
}

// The calls after the work of the box.
export function listEndCalls(): string[] {
    // return ["program:checkLap", "program:startLap", "test-run", "program:checkLapLast", "program:closeTmuxFolders"];
    // return ["program:startSketchLap", "program:checkCodeChange", "program:writeRunReport", "program:closeTmuxFolders"];
    return ["program:startSketchLap", "test-run", "program:end"];
}

export async function assertNamelessEntryStillReachesTheRenameRun(pickAnswer: unknown): Promise<void> {
    const answers = createEndAnswers(createSketchLap(SketchBlock.B_RENAME_FUNCTIONS, { renames: [{ path: "/a.ts", functionName: "alpha" }] }));
    // answers["name:alpha"] = [pickAnswer];
    answers["names:/a.ts"] = [pickAnswer];
    // answers["name-picks"] = [pickAnswer];
    answers["rename-run"] = [{ failedRenames: [], leftLines: [] }];
    const run = await executeLoopWorkflow(answers);
    // assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startSketchLap", "name:alpha", "rename-run", ...listEndCalls()]);
    // assert.deepEqual(run.calls, ["program:start", "name:alpha", "rename-run", ...listEndCalls()]);
    assert.deepEqual(run.calls, ["program:start", "names:/a.ts", "rename-run", ...listEndCalls()]);
    // assert.deepEqual(run.calls, ["program:start", "name-picks", "rename-run", ...listEndCalls()]);
    assert.ok(run.promptsByLabel["rename-run"].includes("'/a.ts' 'alpha'"));
    assert.deepEqual(run.report.filesWithoutReport, []);
}
