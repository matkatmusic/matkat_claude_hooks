// test-helpers The fake answers of one sketch loop run.
import type { FailingTest } from "./listTestRepairBatches.ts";
import { createFailingTest, createTestChunk, createTestJob } from "./loopRecordTestHelper.ts";
import { executeLoopWorkflow, type LoopRun } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";

export function createTestRun(hasPassed: boolean, failingTests: FailingTest[] = [], startError = ""): Record<string, unknown> {
    return { hasPassed, failingTests, startError, note: "" };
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
    return ["test-repair:/repo/red.test.ts", "test-rerun", "program:recordFailingTests"];
}

// The answers up to a suite run. Each call gives new lists: a run takes the answers out of them.
export function createSuiteAnswers(): Record<string, unknown[]> {
    return { "program:startSketchLap": [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)], "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE)] };
}

// The exit box, then a code check that starts the suite. The record answers drive the test phase.
export function executeTestPhase(records: unknown[], answers: Record<string, unknown[]> = {}, maxHelpers = 2): Promise<LoopRun> {
    const checks = [createCodeChange(SketchBlock.B_RUN_FULL_TEST_SUITE), createCodeChange(SketchBlock.B_RUN_IS_COMPLETE)];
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
    return ["program:startSketchLap", "program:checkCodeChange", "test-run", "program:recordFailingTests", ...laterCalls, "program:writeRunReport", "program:closeTmuxFolders"];
}

export function createSketchLap(block: SketchBlock, extraFields: Record<string, unknown> = {}): Record<string, unknown> {
    return { block, debtCounts: {}, ...extraFields };
}

export function createCodeChange(block: SketchBlock, extraFields: Record<string, unknown> = {}): Record<string, unknown> {
    return { block, testStepLines: [], submodulesWithoutTestCommand: [], ...extraFields };
}

// One lap with the given box, then a lap with no debt and a code check that ends the run.
export function executeFixLap(fixLap: Record<string, unknown>, answers: Record<string, unknown[]> = {}, results: Record<string, unknown> = {}): Promise<LoopRun> {
    const laps = [fixLap, createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)];
    return executeLoopWorkflow({ "program:startSketchLap": laps, "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_IS_COMPLETE)], ...answers }, results);
}

// The calls up to the first lap scan.
export function listStartCalls(): string[] {
    return ["program:clearAnswers", "program:recordTypeBaseline", "program:startSketchLap"];
}

export function createFixLapsThenExit(fixLapCount: number): Record<string, unknown>[] {
    const laps: Record<string, unknown>[] = [];
    for (let lapNumber = 0; lapNumber < fixLapCount; lapNumber++)
        laps.push(createSketchLap(SketchBlock.B_FIX_OTHER_DEBT));
    laps.push(createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP));
    return laps;
}

export function createStopLap(): Record<string, unknown> {
    return createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED);
}

export function listCallsAroundWork(workCalls: string[]): string[] {
    return ["program:clearAnswers", "program:recordTypeBaseline", "program:startSketchLap", ...workCalls, "program:startSketchLap", "program:checkCodeChange", "program:writeRunReport", "program:closeTmuxFolders"];
}
