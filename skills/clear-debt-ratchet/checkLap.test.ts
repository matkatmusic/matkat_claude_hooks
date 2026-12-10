#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { buildRepairJobs, listLapLoadFailures, listNewTypeErrors, removeFinishedLapFiles } from "./checkLap.ts";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import { readLapState, readTypeBaseline, writeLapState, writeTypeBaseline } from "./lapState.ts";
import { buildLapState } from "./lapTestHelper.ts";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";
import type { TypeCheckError } from "./typeChecks.ts";

// A project folder with one lap in its state file and a prompts folder.
function createLapProject(): string {
    const projectTop = mkdtempSync(`${tmpdir()}/check-lap-`);
    writeLapState(projectTop, buildLapState({ lapCount: 1 }));
    mkdirSync(getPromptsFolder(projectTop));
    return projectTop;
}

function assertLastCheckWithoutProblemsRemovesTheStateFileAndThePromptsFolder(): void {
    // Finish a last check with no repair job.
    const projectTop = createLapProject();
    removeFinishedLapFiles(projectTop, true, 0);
    // The state is empty again and the prompts folder is gone.
    assert.equal(readLapState(projectTop).lapCount, 0);
    assert.equal(existsSync(getPromptsFolder(projectTop)), false);
}

function assertLastCheckWithProblemsKeepsTheStateFile(): void {
    // Finish a last check with one repair job.
    const projectTop = createLapProject();
    removeFinishedLapFiles(projectTop, true, 1);
    // The state and the prompts folder stay.
    assert.equal(readLapState(projectTop).lapCount, 1);
    assert.equal(existsSync(getPromptsFolder(projectTop)), true);
    // A check that is not the last one keeps them too.
    removeFinishedLapFiles(projectTop, false, 0);
    assert.equal(readLapState(projectTop).lapCount, 1);
}

function buildTypeError(filePath: string, line: number, message = "bad type"): TypeCheckError {
    return { tsconfigPath: "/repo/tsconfig.json", filePath, line, code: "TS2322", message };
}

function assertTypeErrorFromBeforeTheRunGivesNoRepairJob(): void {
    // the baseline holds one type error
    const projectTop = createLapProject();
    writeTypeBaseline(projectTop, [buildTypeError("/repo/a.ts", 1)]);
    // the check sees the same error
    const newErrors = listNewTypeErrors([buildTypeError("/repo/a.ts", 1)], readTypeBaseline(projectTop));
    // no repair job comes out
    assert.deepEqual(buildRepairJobs(newErrors, []), []);
}

function assertTypeErrorFromBeforeTheRunInANewFileGivesNoRepairJob(): void {
    // the baseline holds an error of a.ts
    const projectTop = createLapProject();
    writeTypeBaseline(projectTop, [buildTypeError("/repo/a.ts", 1)]);
    // a split moved the code: the same code and message now show in b.ts, on another line
    const newErrors = listNewTypeErrors([buildTypeError("/repo/b.ts", 9)], readTypeBaseline(projectTop));
    // no repair job comes out
    assert.deepEqual(buildRepairJobs(newErrors, []), []);
}

function assertNewTypeErrorStillGivesARepairJob(): void {
    // the baseline holds one error
    const projectTop = createLapProject();
    writeTypeBaseline(projectTop, [buildTypeError("/repo/a.ts", 1)]);
    // the check sees that error and one with another message
    const typeErrors = [buildTypeError("/repo/a.ts", 1), buildTypeError("/repo/c.ts", 2, "new fault")];
    const newErrors = listNewTypeErrors(typeErrors, readTypeBaseline(projectTop));
    // only the new one gives a repair job
    assert.deepEqual(buildRepairJobs(newErrors, []), [{ filePath: "/repo/c.ts", problems: ["line 2: new fault"] }]);
}

function executeLapProgram(repo: string, program: string): { status: number | null; stdout: string; stderr: string } {
    return spawnSync("bun", [`${import.meta.dirname}/${program}`], { cwd: repo, encoding: "utf8" });
}

function assertCheckWithoutABaselineThrows(): void {
    // a repo where no baseline was recorded
    const repo = createRepo({ "a.ts": getSourceText() });
    const run = executeLapProgram(repo, "checkLap.ts");
    // the check fails and names the missing file
    assert.notEqual(run.status, 0);
    assert.ok(run.stderr.includes("typeBaseline.json"), run.stderr);
}

function assertProjectWithNoTsconfigRecordsAnEmptyBaseline(): void {
    // a repo with no tsconfig.json
    const repo = createRepo({ "a.ts": getSourceText() });
    const record = executeLapProgram(repo, "recordTypeBaseline.ts");
    assert.equal(record.status, 0, record.stderr);
    // no error was found before the run
    assert.deepEqual(JSON.parse(record.stdout), { typeErrorsBeforeRunCount: 0 });
    // the check runs with that baseline and ignores nothing
    const check = executeLapProgram(repo, "checkLap.ts");
    assert.equal(check.status, 0, check.stderr);
    assert.equal(JSON.parse(check.stdout).ignoredTypeErrorCount, 0);
}

function assertLastCheckWithoutProblemsRemovesTheTypeBaseline(): void {
    // a project with a baseline
    const projectTop = createLapProject();
    writeTypeBaseline(projectTop, [buildTypeError("/repo/a.ts", 1)]);
    // the last check finds no problem
    removeFinishedLapFiles(projectTop, true, 0);
    // the baseline is gone
    assert.throws(() => readTypeBaseline(projectTop));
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
    test("test_type_error_from_before_the_run_gives_no_repair_job", assertTypeErrorFromBeforeTheRunGivesNoRepairJob);
    test("test_type_error_from_before_the_run_in_a_new_file_gives_no_repair_job", assertTypeErrorFromBeforeTheRunInANewFileGivesNoRepairJob);
    test("test_new_type_error_still_gives_a_repair_job", assertNewTypeErrorStillGivesARepairJob);
    test("test_check_without_a_baseline_throws", { timeout: 60000 }, assertCheckWithoutABaselineThrows);
    test("test_project_with_no_tsconfig_records_an_empty_baseline", { timeout: 60000 }, assertProjectWithNoTsconfigRecordsAnEmptyBaseline);
    test("test_last_check_without_problems_removes_the_type_baseline", assertLastCheckWithoutProblemsRemovesTheTypeBaseline);
}

if (import.meta.main) {
    main();
}
