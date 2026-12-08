#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildRepairJobs, listLapLoadFailures, removeFinishedLapFiles } from "./checkLap.ts";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import { LapKind } from "./lapAction.ts";
import { readLapState, writeLapState } from "./lapState.ts";

// A project folder with one lap in its state file and a prompts folder.
function createLapProject(): string {
    const projectTop = mkdtempSync(`${tmpdir()}/check-lap-`);
    writeLapState(projectTop, { laps: [{ kind: LapKind.Fix, total: 3, splitFiles: [] }], loadableFiles: [] });
    mkdirSync(getPromptsFolder(projectTop));
    return projectTop;
}

function assertLastCheckWithoutProblemsRemovesTheStateFileAndThePromptsFolder(): void {
    // Finish a last check with no repair job.
    const projectTop = createLapProject();
    removeFinishedLapFiles(projectTop, true, 0);
    // The state is empty again and the prompts folder is gone.
    assert.deepEqual(readLapState(projectTop).laps, []);
    assert.equal(existsSync(getPromptsFolder(projectTop)), false);
}

function assertLastCheckWithProblemsKeepsTheStateFile(): void {
    // Finish a last check with one repair job.
    const projectTop = createLapProject();
    removeFinishedLapFiles(projectTop, true, 1);
    // The state and the prompts folder stay.
    assert.equal(readLapState(projectTop).laps.length, 1);
    assert.equal(existsSync(getPromptsFolder(projectTop)), true);
    // A check that is not the last one keeps them too.
    removeFinishedLapFiles(projectTop, false, 0);
    assert.equal(readLapState(projectTop).laps.length, 1);
}

function buildTypeError(filePath: string, line: number): { tsconfigPath: string; filePath: string; line: number; message: string } {
    return { tsconfigPath: "/repo/tsconfig.json", filePath, line, message: "bad type" };
}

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
    test("test_last_check_without_problems_removes_the_state_file_and_the_prompts_folder", assertLastCheckWithoutProblemsRemovesTheStateFileAndThePromptsFolder);
    test("test_last_check_with_problems_keeps_the_state_file", assertLastCheckWithProblemsKeepsTheStateFile);
    test("test_two_errors_of_one_file_give_one_job_with_two_problems", assertTwoErrorsOfOneFileGiveOneJobWithTwoProblems);
    test("test_load_failure_and_type_error_of_one_file_share_one_job", assertLoadFailureAndTypeErrorOfOneFileShareOneJob);
    test("test_no_errors_give_no_jobs", assertNoErrorsGiveNoJobs);
    test("test_jobs_are_sorted_by_file_path", assertJobsAreSortedByFilePath);
}

if (import.meta.main) {
    main();
}
