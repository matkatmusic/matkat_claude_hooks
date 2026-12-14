// test-helpers
// Turned off as a whole with clearDebtLoopEndJumps.workflow.test.ts.
/*
import { createCheck, createFailingTest, createRecord, createTestJob } from "./loopWorkflowTestHelper.ts";

// One red test run per name, each followed by a record that says the names are new.
export function createRedRuns(...testNames: string[]): Record<string, unknown[]> {
    const answers: Record<string, unknown[]> = { "test-run": [], "program:recordFailingTests": [], "program:checkLapLast": [createCheck()] };
    for (const testName of testNames) {
        answers["test-run"].push({ hasPassed: false, failingTests: [createFailingTest(testName)] });
        answers["program:recordFailingTests"].push(createRecord(false, [createTestJob(testName)]));
    }
    return answers;
}
*/
