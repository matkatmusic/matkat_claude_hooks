// The record program reads the test run from a file and checks each field.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, writeFileSync } from "node:fs";
import { executeRecordProgram, writeRunFile } from "./recordFailingTestsTestHelpers.ts";
import { getRunStatePath } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createFolder } from "./skillBodyTestHelper.ts";

test("test_the_record_program_reads_the_run_from_a_file", () => {
    const repo = createFolder();
    writeFileSync(`${repo}/a.ts`, "export {};\n");
    const run = executeRecordProgram(repo, writeRunFile(JSON.stringify({ kind: "suite", hasPassed: true, failingTests: [] })));
    assert.equal(run.status, 0, run.stderr);
    // assert.equal(JSON.parse(run.stdout).block, SketchBlock.B_REMEMBER_TEST_SUITE_RESULT);
    assert.equal(JSON.parse(run.stdout).block, SketchBlock.B_RUN_IS_COMPLETE);
});

test("test_the_record_program_gives_the_start_error_as_the_note", () => {
    const repo = createFolder();
    const run = executeRecordProgram(repo, writeRunFile(JSON.stringify({ kind: "suite", hasPassed: false, failingTests: [], note: "n", startError: "boom" })));
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).note, "boom");
});

test("test_a_run_file_with_a_missing_field_is_rejected", () => {
    const repo = createFolder();
    const runPath = `${createFolder()}/testRun.json`;
    writeFileSync(runPath, JSON.stringify({ kind: "suite", hasPassed: true, note: "", startError: "" }));
    const run = executeRecordProgram(repo, runPath);
    assert.notEqual(run.status, 0);
    assert.ok(run.stderr.includes("failingTests"), run.stderr);
    assert.equal(existsSync(getRunStatePath(repo)), false);
});
