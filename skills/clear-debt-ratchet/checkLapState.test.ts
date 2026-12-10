#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildRepairJobs, listNewTypeErrors, removeFinishedLapFiles } from "./checkLap.ts";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import { readLapState, readTypeBaseline, writeLapState, writeTypeBaseline } from "./lapState.ts";
import { buildLapState, buildTypeError } from "./lapTestHelper.ts";

// A project folder with one lap in its state file and a prompts folder.
function createLapProject(): string {
    const projectTop = mkdtempSync(`${tmpdir()}/check-lap-state-`);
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

function assertLastCheckWithoutProblemsRemovesTheTypeBaseline(): void {
    // a project with a baseline
    const projectTop = createLapProject();
    writeTypeBaseline(projectTop, [buildTypeError("/repo/a.ts", 1)]);
    // the last check finds no problem
    removeFinishedLapFiles(projectTop, true, 0);
    // the baseline is gone
    assert.throws(readTypeBaseline.bind(null, projectTop));
}

function main(): void {
    test("test_last_check_without_problems_removes_the_state_file_and_the_prompts_folder", assertLastCheckWithoutProblemsRemovesTheStateFileAndThePromptsFolder);
    test("test_last_check_with_problems_keeps_the_state_file", assertLastCheckWithProblemsKeepsTheStateFile);
    test("test_type_error_from_before_the_run_gives_no_repair_job", assertTypeErrorFromBeforeTheRunGivesNoRepairJob);
    test("test_type_error_from_before_the_run_in_a_new_file_gives_no_repair_job", assertTypeErrorFromBeforeTheRunInANewFileGivesNoRepairJob);
    test("test_new_type_error_still_gives_a_repair_job", assertNewTypeErrorStillGivesARepairJob);
    test("test_last_check_without_problems_removes_the_type_baseline", assertLastCheckWithoutProblemsRemovesTheTypeBaseline);
}

if (import.meta.main) {
    main();
}
