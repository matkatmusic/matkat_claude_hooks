// test-helpers
import { createFailingTest } from "./loopWorkflowTestHelper.ts";

export function createRedRun(): Record<string, unknown> {
    return { hasPassed: false, failingTests: [createFailingTest("red")] };
}
