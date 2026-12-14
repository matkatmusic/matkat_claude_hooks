// The four test questions of clear-debt-ratchet-sketch.mmd.
import type { FailingTest } from "./listTestRepairBatches.ts";
import type { RunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { listChangedPaths } from "./testGuardChangedFiles.ts";

// Before the first suite run, a run that found debt is tested even with no change.
export function selectCodeChangeBlock(current: Record<string, string>, state: RunState): SketchBlock {
    const testedHashes = state.suiteFileHashes ?? state.startFileHashes;
    const hasChange = listChangedPaths(testedHashes, current).length > 0;
    if (hasChange)
        return SketchBlock.B_RUN_FULL_TEST_SUITE;
    const hasNoSuiteRun = state.suiteFileHashes === undefined;
    if (hasNoSuiteRun) {
        if (state.hasFoundDebt)
            return SketchBlock.B_RUN_FULL_TEST_SUITE;
    }
    return SketchBlock.B_RUN_IS_COMPLETE;
}

// export const NAMELESS_FAILING_TEST: FailingTest = { file: "", name: "the suite failed with no test name" };
export function createNamelessFailingTest(): FailingTest {
    return { file: "", name: "the suite failed with no test name" };
}

export function formatFailingKey(failingTests: FailingTest[]): string {
    const isNameless = failingTests.length === 0;
    // const tests = isNameless ? [NAMELESS_FAILING_TEST] : failingTests;
    const tests = isNameless ? [createNamelessFailingTest()] : failingTests;
    const names: string[] = [];
    for (const { file, name } of tests)
        names.push(`${file}::${name}`);
    return JSON.stringify(names.sort());
}

export function selectSuiteBlock(hasPassed: boolean, failKey: string, suiteFailKeys: string[]): SketchBlock {
    if (hasPassed)
        return SketchBlock.B_REMEMBER_TEST_SUITE_RESULT;
    // if (suiteFailKeys.includes(failKey))
    const isRepeatFail = suiteFailKeys.includes(failKey);
    if (isRepeatFail)
        return SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS;
    return SketchBlock.B_FIX_CODE_OF_FAILING_TESTS;
}

export function selectRerunBlock(stillFailing: FailingTest[], rerunFailKeys: string[]): SketchBlock {
    const hasFailingTests = stillFailing.length > 0;
    if (!hasFailingTests)
        return SketchBlock.B_FAILING_TESTS_PASS_AGAIN;
    // if (rerunFailKeys.includes(formatFailingKey(stillFailing)))
    const failKey = formatFailingKey(stillFailing);
    const isRepeatFail = rerunFailKeys.includes(failKey);
    if (isRepeatFail)
        return SketchBlock.B_STOP_NO_TEST_REPAIRED;
    return SketchBlock.B_FIX_CODE_OF_FAILING_TESTS;
}
