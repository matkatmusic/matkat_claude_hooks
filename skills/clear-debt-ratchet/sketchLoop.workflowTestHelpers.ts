// test-helpers The fake answers of one sketch loop run.
import { strict as assert } from "node:assert";
import type { FailingTest } from "./listTestRepairBatches.ts";
import { createFailingTest, createTestChunk, createTestJob } from "./loopRecordTestHelper.ts";
import { executeLoopWorkflow, type LoopRun } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";

export function createTestRun(hasPassed: boolean, failingTests: FailingTest[] = [], startError = ""): Record<string, unknown> {
    return { hasPassed, failingTests, startError, note: "" };
}

// Each program agent is a program-runner, each other agent is a code-fixer.
export function assertAgentTypes(run: LoopRun): void {
    for (const label of run.calls) {
        const isChildWorkflow = label.startsWith("workflow:");
        if (isChildWorkflow)
            continue;
        const agentType = label.startsWith("program:") ? "matkat-hooks:program-runner" : "matkat-hooks:code-fixer";
        assert.equal(run.optionsByLabel[label].agentType, agentType, label);
    }
}

export function createRepairJobs(): { filePath: string; problems: string[] }[] {
    return [{ filePath: "/repo/a.ts", problems: ["line 1: x"] }, { filePath: "/repo/b.ts", problems: ["line 1: x"] }];
}

export function createRepairLap(jobs = createRepairJobs(), extraFields: Record<string, unknown> = {}): Record<string, unknown> {
    // return createSketchLap(SketchBlock.B_FIX_TYPE_CHECK_DEBT, { repairJobs: jobs, ...extraFields });
    return createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { repairJobs: jobs, ...extraFields });
}

// The answer of a test agent: 'recorded' or 'complete'.
export function createTestAnswer(outcome: string): Record<string, unknown> {
    return { hasProgramFailed: false, programError: "", outcome };
}

export function createRecordAnswer(block: SketchBlock, failingTests: FailingTest[] = [], groups: unknown[] = []): Record<string, unknown> {
    return { block, failingTests, groups };
}

export function createRedGroups(): unknown[] {
    return [[createTestChunk(createTestJob("red"))]];
}

export function createRedTests(): FailingTest[] {
    return [createFailingTest("red")];
}

export function createFixRecord(): Record<string, unknown> {
    return createRecordAnswer(SketchBlock.B_FIX_CODE_OF_FAILING_TESTS, createRedTests(), createRedGroups());
}

export function createStopRecord(): Record<string, unknown> {
    return createRecordAnswer(SketchBlock.B_STOP_NO_TEST_REPAIRED, createRedTests());
}

// The calls of one fix of the red test.
export function listFixCalls(): string[] {
    // return ["test-repair:/repo/red.test.ts", "test-rerun", "program:recordFailingTests"];
    return ["test-repair:/repo/red.test.ts", "test-rerun"];
}

// The answers up to a suite run. Each call gives new lists: a run takes the answers out of them.
export function createSuiteAnswers(): Record<string, unknown[]> {
    return { "program:startSketchLap": [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)], "program:checkCodeChange": [createCodeChange()] };
}

// The exit box, then a code check that starts the suite. The record answers drive the test phase.
export function executeTestPhase(records: unknown[], answers: Record<string, unknown[]> = {}, maxHelpers = 2): Promise<LoopRun> {
    const checks = [createCodeChange(), createCodeChange()];
    const testRuns = { "test-run": [createTestRun(false), createTestRun(false)], "test-rerun": [createTestRun(false)] };
    return executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)], "program:checkCodeChange": checks, ...testRuns, "program:recordFailingTests": records, ...answers }, {}, maxHelpers);
}

// One fix of the given groups, then the stop box.
export function executeRedThenStop(groups: unknown[], answers: Record<string, unknown[]>, maxHelpers: number): Promise<LoopRun> {
    const records = [createRecordAnswer(SketchBlock.B_FIX_CODE_OF_FAILING_TESTS, [createFailingTest("red")], groups), createRecordAnswer(SketchBlock.B_STOP_NO_TEST_REPAIRED)];
    return executeTestPhase(records, answers, maxHelpers);
}

// The calls from the first lap scan of a run that goes to the suite and ends with the report.
export function listTestPhaseCalls(laterCalls: string[]): string[] {
    // return ["program:startSketchLap", "program:checkCodeChange", "test-run", "program:recordFailingTests", ...laterCalls, "program:writeRunReport", "program:closeTmuxFolders"];
    // The first scan is in program:start, so the list starts after it.
    // return ["program:checkCodeChange", "test-run", "program:recordFailingTests", ...laterCalls, "program:writeRunReport", "program:closeTmuxFolders"];
    return ["test-run", ...laterCalls, "program:end"];
}

export function createSketchLap(block: SketchBlock, extraFields: Record<string, unknown> = {}): Record<string, unknown> {
    return { block, debtCounts: {}, ...extraFields };
}

// export function createCodeChange(block: SketchBlock, extraFields: Record<string, unknown> = {}): Record<string, unknown> {
//     return { block, testStepLines: [], submodulesWithoutTestCommand: [], ...extraFields };
// }
// The code check gives no box now.
export function createCodeChange(extraFields: Record<string, unknown> = {}): Record<string, unknown> {
    return { testStepLines: [], submodulesWithoutTestCommand: [], ...extraFields };
}

// One lap with the given box, then a lap with no debt and a code check that ends the run.
export function executeFixLap(fixLap: Record<string, unknown>, answers: Record<string, unknown[]> = {}, results: Record<string, unknown> = {}): Promise<LoopRun> {
    const laps = [fixLap, createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)];
    return executeLoopWorkflow({ "program:startSketchLap": laps, "program:checkCodeChange": [createCodeChange()], ...answers }, results);
}

// The calls up to the first lap scan.
export function listStartCalls(): string[] {
    // return ["program:clearAnswers", "program:recordTypeBaseline", "program:startSketchLap"];
    return ["program:start"];
}

export function createFixLapsThenExit(fixLapCount: number): Record<string, unknown>[] {
    const laps: Record<string, unknown>[] = [];
    for (let lapNumber = 0; lapNumber < fixLapCount; lapNumber++)
        laps.push(createSketchLap(SketchBlock.B_FIX_OTHER_DEBT));
    laps.push(createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP));
    return laps;
}

// B_STOP_NO_DEBT_REMOVED is out of use: the quickest end of a run is the exit box and a suite that passes.
// export function createStopLap(): Record<string, unknown> {
//     return createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED);
// }
export function createExitLap(): Record<string, unknown> {
    return createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
}

export function listCallsAroundWork(workCalls: string[]): string[] {
    // return ["program:clearAnswers", "program:recordTypeBaseline", "program:startSketchLap", ...workCalls, "program:startSketchLap", "program:checkCodeChange", "program:writeRunReport", "program:closeTmuxFolders"];
    // return ["program:start", ...workCalls, "program:startSketchLap", "program:checkCodeChange", "program:writeRunReport", "program:closeTmuxFolders"];
    return ["program:start", ...workCalls, "program:startSketchLap", "test-run", "program:end"];
}
