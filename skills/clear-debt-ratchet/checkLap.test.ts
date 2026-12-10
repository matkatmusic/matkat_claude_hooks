#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { buildRepairJobs, listLapLoadFailures } from "./checkLap.ts";
import { buildTypeError } from "./lapTestHelper.ts";

function assertTwoErrorsOfOneFileGiveOneJobWithTwoProblems(): void {
    // Give two type errors of one file.
    const jobs = buildRepairJobs([buildTypeError("/repo/a.ts", 1), buildTypeError("/repo/a.ts", 2)], []);
    // One job holds both problems.
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].problems.length, 2);
}

function assertLoadFailureAndTypeErrorOfOneFileShareOneJob(): void {
    // Give one type error and one load failure of one file.
    const jobs = buildRepairJobs([buildTypeError("/repo/a.ts", 1)], [{ filePath: "/repo/a.ts", errorText: "error: boom" }]);
    // One job holds both problems.
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].problems.length, 2);
}

function assertNoErrorsGiveNoJobs(): void {
    // Give no error at all.
    assert.deepEqual(buildRepairJobs([], []), []);
}

function assertJobsAreSortedByFilePath(): void {
    // Give the files in the wrong order, from both sources.
    const jobs = buildRepairJobs([buildTypeError("/repo/c.ts", 1), buildTypeError("/repo/b.ts", 1)], [{ filePath: "/repo/a.ts", errorText: "error: boom" }]);
    // The jobs come out in path order.
    assert.deepEqual([jobs[0].filePath, jobs[1].filePath, jobs[2].filePath], ["/repo/a.ts", "/repo/b.ts", "/repo/c.ts"]);
}

function assertRemovedLoadableFileIsNotALoadFailure(): void {
    // A loadable file that the lap removed is not on the disk.
    assert.deepEqual(listLapLoadFailures([`${tmpdir()}/check-lap-removed.ts`]), []);
}

function main(): void {
    test("test_removed_loadable_file_is_not_a_load_failure", assertRemovedLoadableFileIsNotALoadFailure);
    test("test_two_errors_of_one_file_give_one_job_with_two_problems", assertTwoErrorsOfOneFileGiveOneJobWithTwoProblems);
    test("test_load_failure_and_type_error_of_one_file_share_one_job", assertLoadFailureAndTypeErrorOfOneFileShareOneJob);
    test("test_no_errors_give_no_jobs", assertNoErrorsGiveNoJobs);
    test("test_jobs_are_sorted_by_file_path", assertJobsAreSortedByFilePath);
}

if (import.meta.main) {
    main();
}
