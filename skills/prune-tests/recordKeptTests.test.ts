import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { readKeptLog } from "./keptLog.ts";
import { listTestsInFile } from "./listTests.ts";
import { createVerdictRepo, executeRecordCommand } from "./keptTestHelpers.ts";

test("test_recordKeptTests_adds_a_keep_record_with_the_fingerprint_of_the_test", () => {
    // Step: the log entry holds the title, the fingerprint, and the reason.
    const repoRoot = createVerdictRepo("keep", "test_a");
    const run = executeRecordCommand(repoRoot);
    assert.equal(run.status, 0);
    assert.equal(run.stdout, "kept 1 tests\n");
    const fingerprint = listTestsInFile(repoRoot, "a.test.ts").tests[0].fingerprint;
    assert.deepEqual(readKeptLog(repoRoot), [{ test: "test_a", fingerprint, reason: "useful" }]);
});

test("test_recordKeptTests_does_not_add_a_prune_record", () => {
    // Step: a record of the judge file with verdict prune stays out of the log.
    const repoRoot = createVerdictRepo("prune", "test_a");
    assert.equal(executeRecordCommand(repoRoot).stdout, "kept 0 tests\n");
    assert.deepEqual(readKeptLog(repoRoot), []);
});

test("test_recordKeptTests_replaces_the_entry_on_a_second_run", () => {
    // Step: two runs leave one entry for one test.
    const repoRoot = createVerdictRepo("keep", "test_a");
    executeRecordCommand(repoRoot);
    executeRecordCommand(repoRoot);
    assert.equal(readKeptLog(repoRoot).length, 1);
});

test("test_recordKeptTests_keeps_an_entry_whose_test_no_longer_exists", () => {
    // Step: the old entry stays in the log next to the new one.
    const repoRoot = createVerdictRepo("keep", "test_a");
    const oldEntry = { test: "test_gone", fingerprint: "cccccccccccc", reason: "useful" };
    mkdirSync(`${repoRoot}/.claude`);
    writeFileSync(`${repoRoot}/.claude/prune-tests-kept.json`, JSON.stringify([oldEntry]));
    executeRecordCommand(repoRoot);
    assert.deepEqual(readKeptLog(repoRoot)[0], oldEntry);
    assert.equal(readKeptLog(repoRoot).length, 2);
});

// Turned off: a bad record no longer stops the run.
// test("test_recordKeptTests_fails_on_a_title_that_is_not_in_the_file", () => {
//     // Step: a wrong verdict record stops the run and writes no log.
//     const repoRoot = createVerdictRepo("keep", "test_gone");
//     const run = executeRecordCommand(repoRoot);
//     assert.notEqual(run.status, 0);
//     assert.deepEqual(readKeptLog(repoRoot), []);
// });

test("test_recordKeptTests_leaves_a_bad_record_out_of_the_log_and_goes_on", () => {
    // Step: a wrong title is not saved, and the program succeeds.
    const repoRoot = createVerdictRepo("keep", "test_gone");
    const run = executeRecordCommand(repoRoot);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readKeptLog(repoRoot), []);
});
