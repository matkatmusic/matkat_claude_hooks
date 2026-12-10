// The test step repairs one test file per agent, in batches, with at most maxHelpers agents.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
// import { tmpdir } from "node:os";
import type { TestRepairJob } from "./listTestRepairBatches.ts";
// import { listTestRepairGroups } from "./listTestRepairGroups.ts";
import { createCheck, createFailingTest, createLap, createRecord, createTestJob, executeLoopWorkflow, type LoopRun } from "./loopWorkflowTestHelper.ts";

// One red test run with a record of the given batches, then a green one.
function executeRedThenGreen(batches: TestRepairJob[][], extraAnswers: Record<string, unknown[]>, maxHelpers: number): Promise<LoopRun> {
    const record = createRecord(false, ...batches);
    const failingTests = [];
    for (const name of record.failingTests as string[])
        failingTests.push(createFailingTest(name));
    const answers = { "program:startLap": [createLap("done"), createLap("done")], "test-run": [{ hasPassed: false, failingTests }, { hasPassed: true, failingTests: [] }], "program:recordFailingTests": [record], "program:checkLapLast": [createCheck()], ...extraAnswers };
    return executeLoopWorkflow(answers, {}, maxHelpers);
}

function listTestRepairCalls(run: LoopRun): string[] {
    const repairCalls: string[] = [];
    for (const call of run.calls) {
        const isTestRepair = call.startsWith("test-repair:");
        if (isTestRepair)
            repairCalls.push(call);
    }
    return repairCalls;
}

// Out of use: the test step repairs groups of chunks now. See clearDebtLoopTestChunks.workflow.test.ts.
// async function assertThreeJobsOfOneBatchRunTwoAtATime(): Promise<void> {
//     // Three test files that share no file, two helpers.
//     const run = await executeRedThenGreen([[createTestJob("a"), createTestJob("b"), createTestJob("c")]], {}, 2);
//     // Two repair agents run at the same time, never three, and each file has an agent.
//     assert.equal(run.maxInFlight, 2);
//     assert.deepEqual(listTestRepairCalls(run), ["test-repair:/repo/a.test.ts", "test-repair:/repo/b.test.ts", "test-repair:/repo/c.test.ts"]);
// }
//
// async function assertTwoBatchesOfOneJobRunOneAfterTheOther(): Promise<void> {
//     // Two test files that share a file are in two batches.
//     const run = await executeRedThenGreen([[createTestJob("a", "/repo/s.ts")], [createTestJob("b", "/repo/s.ts")]], {}, 2);
//     // The agents never run at the same time, and the first batch goes first.
//     assert.equal(run.maxInFlight, 1);
//     assert.deepEqual(listTestRepairCalls(run), ["test-repair:/repo/a.test.ts", "test-repair:/repo/b.test.ts"]);
// }
//
// async function assertMoreJobsThanHelpersAllGetAnAgent(): Promise<void> {
//     // Five test files in one batch, two helpers.
//     const run = await executeRedThenGreen([[createTestJob("a"), createTestJob("b"), createTestJob("c"), createTestJob("d"), createTestJob("e")]], {}, 2);
//     // Never more than two at a time, and each file has an agent.
//     assert.equal(run.maxInFlight, 2);
//     assert.equal(listTestRepairCalls(run).length, 5);
// }

async function assertADeadRepairAgentIsInTheReportAndTheOthersContinue(): Promise<void> {
    // The agent of file b dies.
    const run = await executeRedThenGreen([[createTestJob("a"), createTestJob("b"), createTestJob("c")]], { "test-repair:/repo/b.test.ts": [null] }, 2);
    // The test file path is in the report, and the other two agents still ran.
    assert.deepEqual(run.report.filesWithoutReport, ["/repo/b.test.ts"]);
    assert.equal(listTestRepairCalls(run).length, 3);
}

async function assertTheRepairPromptHoldsTheFileListAndEveryTestName(): Promise<void> {
    // One test file with two failing tests and one shared source file.
    const job = { sourcePath: "/repo/a.test.ts", testNames: ["first", "second"], fileSet: ["/repo/a.test.ts", "/repo/a.ts"] };
    const run = await executeRedThenGreen([[job]], {}, 2);
    // The prompt holds each file of the list and each test name.
    const prompt = run.promptsByLabel["test-repair:/repo/a.test.ts"];
    for (const text of [...job.fileSet, ...job.testNames])
        assert.ok(prompt.includes(text), text);
}

async function assertTheTestRunSchemaRequiresTheFileAndTheNameOfEachFailingTest(): Promise<void> {
    // A red run: the test-run agent gets a schema.
    const run = await executeRedThenGreen([[createTestJob("a")]], {}, 2);
    // Each failing test needs a file and a name.
    assert.deepEqual(run.optionsByLabel["test-run"].schema!.properties.failingTests.items.required, ["file", "name"]);
}

// Obsolete: the record answer comes from the answer file, so the runner has no schema for it.
// async function assertTheRecordSchemaRequiresTheGroupsWithTheFieldsOfARealJob(): Promise<void> {
//     // The chunk of the real program for one test file.
//     const folder = realpathSync(mkdtempSync(`${tmpdir()}/test schema-`));
//     writeFileSync(`${folder}/a.test.ts`, "\n");
//     const realChunk = listTestRepairGroups([{ file: `${folder}/a.test.ts`, name: "one" }])[0][0];
//     // The record agent gets a schema.
//     const run = await executeRedThenGreen([[createTestJob("a")]], {}, 2);
//     const schema = run.optionsByLabel["program:recordFailingTests"].schema!;
//     // The schema requires the groups, and the fields of a job and of a chunk are the fields of the real ones.
//     assert.ok(schema.required.includes("groups"));
//     assert.deepEqual(Object.keys(schema.properties.groups.items.items.properties), Object.keys(realChunk));
//     assert.deepEqual(Object.keys(schema.properties.groups.items.items.properties.jobs.items.properties), Object.keys(realChunk.jobs[0]));
// }

function main(): void {
    test("test_the_test_run_schema_requires_the_file_and_the_name_of_each_failing_test", assertTheTestRunSchemaRequiresTheFileAndTheNameOfEachFailingTest);
    // test("test_the_record_schema_requires_the_groups_with_the_fields_of_a_real_job", assertTheRecordSchemaRequiresTheGroupsWithTheFieldsOfARealJob);
    // test("test_three_jobs_of_one_batch_run_two_at_a_time", assertThreeJobsOfOneBatchRunTwoAtATime);
    // test("test_two_batches_of_one_job_run_one_after_the_other", assertTwoBatchesOfOneJobRunOneAfterTheOther);
    // test("test_more_jobs_than_helpers_all_get_an_agent", assertMoreJobsThanHelpersAllGetAnAgent);
    test("test_a_dead_repair_agent_is_in_the_report_and_the_others_continue", assertADeadRepairAgentIsInTheReportAndTheOthersContinue);
    test("test_the_repair_prompt_holds_the_file_list_and_every_test_name", assertTheRepairPromptHoldsTheFileListAndEveryTestName);
}

if (import.meta.main) {
    main();
}
