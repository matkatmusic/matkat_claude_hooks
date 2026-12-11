// The failing tests and the record answer of the test step, for the loop workflow tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createFailingTest, createTestChunk, createTestJob } from "./loopRecordTestHelper.ts";

// function assertFailingTestPutsNameInFilePath(): void {
//     // Make a failing test named alpha.
//     const failingTest = createFailingTest("alpha");
//     // The file is the alpha test file in /repo.
//     assert.equal(failingTest.file, "/repo/alpha.test.ts");
// }

// function assertFailingTestKeepsName(): void {
//     // Make a failing test named alpha.
//     const failingTest = createFailingTest("alpha");
//     // The name is alpha.
//     assert.equal(failingTest.name, "alpha");
// }

// function assertFailingTestAcceptsEmptyName(): void {
//     // Make a failing test with an empty name.
//     const failingTest = createFailingTest("");
//     // The file has an empty stem and the name is empty.
//     assert.deepEqual(failingTest, { file: "/repo/.test.ts", name: "" });
// }

// function assertJobWithoutSharedFilesHasOnlySourcePath(): void {
//     // Make a job with no shared files.
//     const job = createTestJob("alpha");
//     // The file set holds the source path alone.
//     assert.deepEqual(job.fileSet, ["/repo/alpha.test.ts"]);
// }

// function assertJobPutsSharedFilesAfterSourcePath(): void {
//     // Make a job with two shared files.
//     const job = createTestJob("alpha", "/repo/a.ts", "/repo/b.ts");
//     // The source path comes first, then the shared files in order.
//     assert.deepEqual(job.fileSet, ["/repo/alpha.test.ts", "/repo/a.ts", "/repo/b.ts"]);
// }

// function assertJobHasOneTestNameAndSourcePath(): void {
//     // Make a job named alpha.
//     const job = createTestJob("alpha");
//     // The source path is the test file and the test names hold only alpha.
//     assert.equal(job.sourcePath, "/repo/alpha.test.ts");
//     assert.deepEqual(job.testNames, ["alpha"]);
// }

// function assertChunkWithNoJobsIsEmpty(): void {
//     // Make a chunk with no jobs.
//     const chunk = createTestChunk();
//     // The chunk has no jobs and no files.
//     assert.deepEqual(chunk, { jobs: [], fileSet: [] });
// }

// function assertChunkKeepsJobsInOrder(): void {
//     // Make two jobs and put them in one chunk.
//     const firstJob = createTestJob("alpha");
//     const secondJob = createTestJob("beta");
//     const chunk = createTestChunk(firstJob, secondJob);
//     // The chunk holds the same jobs in the same order.
//     assert.deepEqual(chunk.jobs, [firstJob, secondJob]);
// }

// function assertChunkJoinsFileSetsWithoutRepeats(): void {
//     // Make two jobs that share one file.
//     const firstJob = createTestJob("alpha", "/repo/shared.ts");
//     const secondJob = createTestJob("beta", "/repo/shared.ts");
//     // Put both jobs in one chunk.
//     const chunk = createTestChunk(firstJob, secondJob);
//     // The shared file shows once, in the order that it first appears.
//     assert.deepEqual(chunk.fileSet, ["/repo/alpha.test.ts", "/repo/shared.ts", "/repo/beta.test.ts"]);
// }

// test("test_createFailingTest_puts_the_name_in_the_file_path", assertFailingTestPutsNameInFilePath);
// test("test_createFailingTest_keeps_the_name", assertFailingTestKeepsName);
// test("test_createFailingTest_accepts_an_empty_name", assertFailingTestAcceptsEmptyName);
// test("test_createTestJob_without_shared_files_has_only_the_source_path", assertJobWithoutSharedFilesHasOnlySourcePath);
// test("test_createTestJob_puts_shared_files_after_the_source_path", assertJobPutsSharedFilesAfterSourcePath);
// test("test_createTestJob_has_one_test_name_and_the_source_path", assertJobHasOneTestNameAndSourcePath);
// test("test_createTestChunk_with_no_jobs_is_empty", assertChunkWithNoJobsIsEmpty);
// test("test_createTestChunk_keeps_the_jobs_in_order", assertChunkKeepsJobsInOrder);
// test("test_createTestChunk_joins_the_file_sets_without_repeats", assertChunkJoinsFileSetsWithoutRepeats);
