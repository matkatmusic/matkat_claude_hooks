// The four test questions of clear-debt-ratchet-sketch.mmd.
import type { FailingTest } from "./listTestRepairBatches.ts";
import { SketchBlock } from "./sketchBlock.ts";

export const NAMELESS_FAILING_TEST: FailingTest = { file: "", name: "the suite failed with no test name" };

export function formatFailingKey(failingTests: FailingTest[]): string {
    const isNameless = failingTests.length === 0;
    const tests = isNameless ? [NAMELESS_FAILING_TEST] : failingTests;
    const names: string[] = [];
    for (const { file, name } of tests)
        names.push(`${file}::${name}`);
    return JSON.stringify(names.sort());
}

export function selectSuiteBlock(hasPassed: boolean, failKey: string, suiteFailKeys: string[]): SketchBlock {
    if (hasPassed)
        return SketchBlock.B_REMEMBER_TEST_SUITE_RESULT;
    if (suiteFailKeys.includes(failKey))
        return SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS;
    return SketchBlock.B_FIX_CODE_OF_FAILING_TESTS;
}

export function selectRerunBlock(stillFailing: FailingTest[], rerunFailKeys: string[]): SketchBlock {
    const hasFailingTests = stillFailing.length > 0;
    if (!hasFailingTests)
        return SketchBlock.B_FAILING_TESTS_PASS_AGAIN;
    if (rerunFailKeys.includes(formatFailingKey(stillFailing)))
        return SketchBlock.B_STOP_NO_TEST_REPAIRED;
    return SketchBlock.B_FIX_CODE_OF_FAILING_TESTS;
}
