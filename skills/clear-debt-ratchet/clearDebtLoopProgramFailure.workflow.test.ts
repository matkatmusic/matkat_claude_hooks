// A program that fails ends the loop at once and the report names the program and its error.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createFailingTest, createLap, createProgramFailure, createRecord, createTestJob, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

function createRedRun(): Record<string, unknown> {
    return { hasPassed: false, failingTests: [createFailingTest("red")] };
}

async function assertStartLapFailureOnTheFirstLapEndsTheLoop(): Promise<void> {
    // Scenario: startLap.ts exits with code 1 on the first lap. No test run, no second startLap.
    const run = await executeLoopWorkflow({ "program:startLap": [createProgramFailure("Two files get the same new name")] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:startLap", error: "Two files get the same new name" });
    assert.equal(run.report.deadAgent, null);
}
test("test_start_lap_failure_on_the_first_lap_ends_the_loop", assertStartLapFailureOnTheFirstLapEndsTheLoop);

async function assertClearFailureEndsTheLoop(): Promise<void> {
    // old answers stay, so no program of the loop runs
    const run = await executeLoopWorkflow({ "program:clearAnswers": [createProgramFailure("no permission")] });
    assert.deepEqual(run.calls, ["program:clearAnswers"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:clearAnswers", error: "no permission" });
}
test("test_clear_failure_ends_the_loop", assertClearFailureEndsTheLoop);

async function assertStartLapFailureOnALaterLapEndsTheLoop(): Promise<void> {
    // Scenario: lap 1 ends, the test repair runs, lap 2 fails. No second test run.
    const answers = { "program:startLap": [createLap("done"), createProgramFailure("boom")], "test-run": [createRedRun()], "program:recordFailingTests": [createRecord(false, [createTestJob("red")])] };
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:recordFailingTests", "test-repair:/repo/red.test.ts", "program:startLap"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:startLap", error: "boom" });
}
test("test_start_lap_failure_on_a_later_lap_ends_the_loop", assertStartLapFailureOnALaterLapEndsTheLoop);

async function assertCheckLapFailureEndsTheLoop(): Promise<void> {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("fix")], "program:checkLap": [createProgramFailure("eslint crashed")] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLap"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:checkLap", error: "eslint crashed" });
}
test("test_check_lap_failure_ends_the_loop", assertCheckLapFailureEndsTheLoop);

async function assertCheckLapLastFailureIsInTheReport(): Promise<void> {
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit")], "program:checkLapLast": [createProgramFailure("eslint crashed")] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:checkLapLast"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:checkLapLast", error: "eslint crashed" });
}
test("test_check_lap_last_failure_is_in_the_report", assertCheckLapLastFailureIsInTheReport);

async function assertRecordFailingTestsFailureEndsTheLoop(): Promise<void> {
    // Scenario: recordFailingTests.ts throws. No test repair, no last check.
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("done")], "test-run": [createRedRun()], "program:recordFailingTests": [createProgramFailure("not absolute")] });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:recordFailingTests"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:recordFailingTests", error: "not absolute" });
}
test("test_record_failing_tests_failure_ends_the_loop", assertRecordFailingTestsFailureEndsTheLoop);

async function assertAnAnswerWithoutFailureGoesOn(): Promise<void> {
    // Scenario: exit code 0 with warnings on stderr is not a failure.
    const answers = { "program:startLap": [{ ...createLap("done"), hasProgramFailed: false, programError: "" }], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "test-run", "program:checkLapLast"]);
    assert.equal(run.report.failedProgram, null);
}
test("test_an_answer_without_failure_goes_on", assertAnAnswerWithoutFailureGoesOn);

async function assertProgramSchemaHasTheFailureFields(): Promise<void> {
    // The runner can report a failure, so it does not invent a result.
    const run = await executeLoopWorkflow({ "program:startLap": [createLap("limit")], "program:checkLapLast": [createCheck()] });
    const schema = run.optionsByLabel["program:startLap"].schema!;
    assert.ok(schema.required.includes("hasProgramFailed"));
    assert.ok("programError" in schema.properties);
    // Obsolete: the runner returns no lap fields, the lap comes from the answer file.
    // assert.ok("action" in schema.properties);
}
test("test_program_schema_has_the_failure_fields", assertProgramSchemaHasTheFailureFields);

async function assertTestRunSchemaHasNoFailureFields(): Promise<void> {
    const answers = { "program:startLap": [createLap("done")], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
    const run = await executeLoopWorkflow(answers);
    assert.ok(!("hasProgramFailed" in run.optionsByLabel["test-run"].schema!.properties));
}
test("test_test_run_schema_has_no_failure_fields", assertTestRunSchemaHasNoFailureFields);
