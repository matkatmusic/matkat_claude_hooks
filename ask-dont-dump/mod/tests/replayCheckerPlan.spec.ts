// @ts-ignore bun:test has no types in this tsconfig
import { expect, test } from "bun:test";
import { buildRunPlan } from "./replayCheckerPlan";

function assertNoArgumentsPlansBothVersionsThreeTimes(): void {
    const context = { dir: "", hasNewPromptOverride: false, logFilePath: "", tokenTotals: { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 }, prompts: { OLD: "", NEW: "" } };
    expect(buildRunPlan(context, [], [])).toEqual({ versionsToRun: ["OLD", "NEW"], samplesToRun: [], runsPerSample: 3, isSingleRun: false });
}
test("no arguments plans both versions three times each", assertNoArgumentsPlansBothVersionsThreeTimes);
