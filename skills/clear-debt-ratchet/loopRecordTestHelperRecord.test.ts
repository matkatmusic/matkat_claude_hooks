// The record answer of the test step, for the loop workflow tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRecord, createRecordFromGroups, createTestChunk, createTestJob } from "./loopRecordTestHelper.ts";

// function assertRecordFromNoGroupsHasNoFailingTests(): void {
//     // Make a record from no groups.
//     const record = createRecordFromGroups(false, []);
//     // The record has no failing tests and no groups.
//     assert.deepEqual(record, { isSameAsLastRun: false, failingTests: [], groups: [] });
// }

// function assertRecordFromGroupsListsFailingTestsInOrder(): void {
//     // Make two groups: the first has two chunks and the second has one chunk.
//     const groups = [
//         [createTestChunk(createTestJob("alpha")), createTestChunk(createTestJob("beta"))],
//         [createTestChunk(createTestJob("gamma"))],
//     ];
//     // Make the record from the groups.
//     const record = createRecordFromGroups(true, groups);
//     // The failing tests list all three names in order.
//     assert.deepEqual(record.failingTests, ["alpha", "beta", "gamma"]);
// }

// function assertRecordFromGroupsKeepsFlagAndGroups(): void {
//     // Make one group with one chunk.
//     const groups = [[createTestChunk(createTestJob("alpha"))]];
//     // Make the record with the flag set to true.
//     const record = createRecordFromGroups(true, groups);
//     // The record keeps the flag and the same groups.
//     assert.equal(record.isSameAsLastRun, true);
//     assert.equal(record.groups, groups);
// }

// function assertRecordWithNoJobGroupsIsEmpty(): void {
//     // Make a record with no job groups.
//     const record = createRecord(false);
//     // The record has no failing tests and no groups.
//     assert.deepEqual(record, { isSameAsLastRun: false, failingTests: [], groups: [] });
// }

// function assertRecordPutsEachJobInOwnChunk(): void {
//     // Make one job group with two jobs.
//     const firstJob = createTestJob("alpha");
//     const secondJob = createTestJob("beta");
//     // Make the record from that group.
//     const record = createRecord(false, [firstJob, secondJob]);
//     // The record has one group with two chunks, one job each.
//     assert.deepEqual(record.groups, [[createTestChunk(firstJob), createTestChunk(secondJob)]]);
// }

// function assertRecordMakesOneGroupForEachJobGroup(): void {
//     // Make a record from two job groups.
//     const record = createRecord(true, [createTestJob("alpha")], [createTestJob("beta")]);
//     // The record has two groups and lists both failing tests in order.
//     assert.equal((record.groups as unknown[]).length, 2);
//     assert.deepEqual(record.failingTests, ["alpha", "beta"]);
// }

// function assertRecordKeepsSameAsLastRunFlag(): void {
//     // Make a record with the flag set to true.
//     const record = createRecord(true, [createTestJob("alpha")]);
//     // The record keeps the flag.
//     assert.equal(record.isSameAsLastRun, true);
// }

// test("test_createRecordFromGroups_with_no_groups_has_no_failing_tests", assertRecordFromNoGroupsHasNoFailingTests);
// test("test_createRecordFromGroups_lists_the_failing_tests_in_order", assertRecordFromGroupsListsFailingTestsInOrder);
// test("test_createRecordFromGroups_keeps_the_flag_and_the_groups", assertRecordFromGroupsKeepsFlagAndGroups);
// test("test_createRecord_with_no_job_groups_is_empty", assertRecordWithNoJobGroupsIsEmpty);
// test("test_createRecord_puts_each_job_in_its_own_chunk", assertRecordPutsEachJobInOwnChunk);
// test("test_createRecord_makes_one_group_for_each_job_group", assertRecordMakesOneGroupForEachJobGroup);
// test("test_createRecord_keeps_the_same_as_last_run_flag", assertRecordKeepsSameAsLastRunFlag);
