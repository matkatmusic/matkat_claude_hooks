// test-helpers
import type { TestRepairJob } from "./listTestRepairBatches.ts";
import { createRecord, type LoopRun } from "./loopWorkflowTestHelper.ts";
import { executeRedThenStop } from "./sketchLoop.workflowTestHelpers.ts";

// One red test run with a record of the given batches, then the stop box.
export function executeRedThenGreen(batches: TestRepairJob[][], extraAnswers: Record<string, unknown[]>, maxHelpers: number): Promise<LoopRun> {
    const record = createRecord(false, ...batches);
    // const failingTests = [];
    // for (const name of record.failingTests as string[])
    //     failingTests.push(createFailingTest(name));
    // const answers = { "program:startLap": [createLap("done"), createLap("done")], "test-run": [{ hasPassed: false, failingTests }, { hasPassed: true, failingTests: [] }], "program:recordFailingTests": [record], "program:checkLapLast": [createCheck()], ...extraAnswers };
    // return executeLoopWorkflow(answers, {}, maxHelpers);
    return executeRedThenStop(record.groups as unknown[], extraAnswers, maxHelpers);
}

export function listTestRepairCalls(run: LoopRun): string[] {
    const repairCalls: string[] = [];
    for (const call of run.calls) {
        const isTestRepair = call.startsWith("test-repair:");
        if (isTestRepair)
            repairCalls.push(call);
    }
    return repairCalls;
}
