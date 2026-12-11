// The exported value jobs, and the batches that keep two jobs away from one file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { splitJobsIntoBatches } from "./exportedValueJobs.ts";
import { createJob, listJobsForMessageLine } from "./exportedValueJobsTestHelpers.ts";

test("test_file_with_flagged_exported_value_gives_one_job", () => {
    // The message sits on the line of the exported value.
    const jobs = listJobsForMessageLine(2, []);
    // One job holds the file, the value name and the message.
    assert.deepEqual(jobs, [{ sourcePath: "/repo/a.ts", valueNames: ["LIMIT"], messages: [{ line: 2, column: 1, message: "debt" }], fileSet: ["/repo/a.ts"] }]);
});

test("test_file_with_only_local_debt_gives_no_job", () => {
    // The message sits on a line with no exported value.
    const jobs = listJobsForMessageLine(5, []);
    // No job exists.
    assert.deepEqual(jobs, []);
});

test("test_job_file_set_holds_source_and_each_importer", () => {
    // Two files import the source file, given out of order.
    const jobs = listJobsForMessageLine(2, ["/repo/c.ts", "/repo/0.ts"]);
    // The source is first, then the importers in path order.
    assert.deepEqual(jobs[0].fileSet, ["/repo/a.ts", "/repo/0.ts", "/repo/c.ts"]);
});

test("test_jobs_with_a_shared_importer_go_to_different_batches", () => {
    // Both jobs edit shared.ts.
    const first = createJob("/a.ts", ["/shared.ts"]);
    const second = createJob("/b.ts", ["/shared.ts"]);
    // Each job gets its own batch, in path order.
    assert.deepEqual(splitJobsIntoBatches([second, first]), [[first], [second]]);
});

test("test_jobs_with_separate_files_share_one_batch", () => {
    // No file is in both jobs.
    const first = createJob("/a.ts", ["/c.ts"]);
    const second = createJob("/b.ts", ["/d.ts"]);
    // One batch holds both jobs.
    assert.deepEqual(splitJobsIntoBatches([first, second]), [[first, second]]);
});

test("test_every_job_is_in_exactly_one_batch", () => {
    // The source of one job is an importer of another job, and one job is separate.
    const jobs = [createJob("/a.ts", []), createJob("/b.ts", ["/a.ts"]), createJob("/c.ts", [])];
    const batches = splitJobsIntoBatches(jobs);
    // The larger file set comes first, and each job shows one time.
    assert.deepEqual(batches, [[jobs[1], jobs[2]], [jobs[0]]]);
});

test("test_no_jobs_give_no_batches", () => {
    // The list of jobs is empty.
    const batches = splitJobsIntoBatches([]);
    // No batch exists.
    assert.deepEqual(batches, []);
});
