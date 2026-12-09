/* Out of use: the loop is now clearDebtLoop.workflow.js.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatLastStep, formatTestStep } from "./skillBodyEndSteps.ts";

function buildTestStep(): string {
    return formatTestStep({ maxHelpers: 7, filesPerAgent: 1, projectTop: "/p", workingFolder: "/p", logPath: "/p/log.json", maxFileLines: 100 });
}

function assertTestStepHolds(text: string): void {
    assert.ok(buildTestStep().includes(text));
}
test("test_test_step_runs_the_record_program", assertTestStepHolds.bind(null, `bun "${import.meta.dirname}/recordFailingTests.ts"`));
test("test_test_step_reads_the_same_as_last_run_answer", assertTestStepHolds.bind(null, "isSameAsLastRun"));

function assertTestStepKeepsTheLapState(): void {
    // --last removes the lap count and the stored failing tests
    assert.equal(buildTestStep().includes("--last"), false);
}
test("test_test_step_keeps_the_lap_state", assertTestStepKeepsTheLapState);

function assertLastStepHolds(text: string): void {
    assert.ok(formatLastStep().includes(text));
}
test("test_last_step_runs_the_last_check", assertLastStepHolds.bind(null, `bun "${import.meta.dirname}/checkLap.ts" --last`));
test("test_last_step_reports_the_lap_count", assertLastStepHolds.bind(null, "lapCount"));
test("test_last_step_reports_the_files_with_debt", assertLastStepHolds.bind(null, "filesWithDebt"));
*/
