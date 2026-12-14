// test-helpers Runs a red test step with groups of linked chunks, and builds those groups.

import { createTestChunk, createTestJob, type LoopRun } from "./loopWorkflowTestHelper.ts";
import type { TestRepairChunk } from "./listTestRepairGroups.ts";
import { executeRedThenStop } from "./sketchLoop.workflowTestHelpers.ts";

export function executeRedThenGreen(groups: TestRepairChunk[][], extraAnswers: Record<string, unknown[]>, maxHelpers: number): Promise<LoopRun> {
    // const record = createRecordFromGroups(false, groups);
    // const failingTests = [];
    // for (const name of record.failingTests as string[])
    //     failingTests.push(createFailingTest(name));
    // const answers = { "program:startLap": [createLap("done"), createLap("done")], "test-run": [{ hasPassed: false, failingTests }, { hasPassed: true, failingTests: [] }], "program:recordFailingTests": [record], "program:checkLapLast": [createCheck()], ...extraAnswers };
    // return executeLoopWorkflow(answers, {}, maxHelpers);
    return executeRedThenStop(groups, extraAnswers, maxHelpers);
}

export function listRepairCalls(run: LoopRun): string[] {
    const repairCalls: string[] = [];
    for (const call of run.calls) {
        const isTestRepair = call.startsWith("test-repair:");
        if (isTestRepair)
            repairCalls.push(call);
    }
    return repairCalls;
}

// Each size is the number of test files of one chunk. All files of the group share one source file.
export function createLinkedGroup(prefix: string, ...chunkSizes: number[]): TestRepairChunk[] {
    const chunks: TestRepairChunk[] = [];
    for (const [chunkIndex, size] of chunkSizes.entries()) {
        const jobs = [];
        for (let index = 0; index < size; index++)
            jobs.push(createTestJob(`${prefix}${chunkIndex}x${index}`, `/repo/${prefix}-shared.ts`));
        chunks.push(createTestChunk(...jobs));
    }
    return chunks;
}
