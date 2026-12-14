#!/usr/bin/env bun
/* Turned off: S_TURN_OFF_OLD turned off checkLap.ts, which this file tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { readFileSync, writeFileSync } from "node:fs";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";
import { executeLapProgram } from "./checkLapProgramsTestHelpers.ts";

test("test_check_without_a_baseline_throws", { timeout: 60000 }, () => {
    // a repo where no baseline was recorded
    const repo = createRepo({ "a.ts": getSourceText() });
    const run = executeLapProgram(repo, "checkLap.ts");
    // the check fails and names the missing file
    assert.notEqual(run.status, 0);
    assert.ok(run.stderr.includes("typeBaseline.json"), run.stderr);
});

// Turned off: the run start of the sketch records no type baseline, so checkLap.ts has nothing to compare with.
*/
/*
test("test_project_with_no_tsconfig_records_an_empty_baseline", { timeout: 60000 }, () => {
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
});

test("test_the_check_gives_the_helper_lines_to_the_user_also_at_the_last_check", { timeout: 60000 }, () => {
    // the loop gives the lines of its helpers as one argument
    const repo = createRepo({ "a.ts": getSourceText() });
    executeLapProgram(repo, "recordTypeBaseline.ts");
    const check = executeLapProgram(repo, "checkLap.ts", "--last", `["left for you: a.ts: reason"]`);
    assert.equal(check.status, 0, check.stderr);
    assert.deepEqual(JSON.parse(check.stdout).leftForYou, ["left for you: a.ts: reason"]);
});
*/
/*

// Obsolete: checkLap.ts puts no file back now. checkDebt.ts reports a lost test.
// test("test_check_restores_a_test_that_the_lap_turned_off", { timeout: 60000 }, () => {
//     // a repo with one test, and a record from before the lap
//     const repo = createRepo({ "a.test.ts": `test("a", run);\n` });
//     executeLapProgram(repo, "recordTypeBaseline.ts");
//     // the lap comments the test out
//     writeFileSync(`${repo}/a.test.ts`, `// test("a", run);\n`);
//     const check = executeLapProgram(repo, "checkLap.ts");
//     // the test is back and the check tells the user
//     assert.equal(readFileSync(`${repo}/a.test.ts`, "utf8"), `test("a", run);\n`);
//     assert.equal(JSON.parse(check.stdout).leftForYou.length, 1);
// });
*/
