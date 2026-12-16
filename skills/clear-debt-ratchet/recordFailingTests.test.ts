import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
// import { readLapState } from "./lapState.ts";
// import { storeFailingTests } from "./recordFailingTests.ts";
// import { listFileHashes } from "./fileHashes.ts";
import { writeRunFile } from "./recordFailingTestsTestHelpers.ts";
import { readRunState } from "./runState.ts";
import { formatFailingKey } from "./selectSuiteBlock.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createFolder } from "./skillBodyTestHelper.ts";
// import { executeProgram } from "./recordFailingTestsTestHelpers.ts";

// Turned off: the sketch compares with every earlier run, not only with the last one.
// test("test_first_run_is_not_the_same_and_stores_the_names", () => {
//     // No run before this one.
//     const repo = createFolder();
//     assert.deepEqual(storeFailingTests(repo, ["b", "a"]), { isSameAsLastRun: false, failingTests: ["a", "b"] });
//     // The sorted names are in the state file.
//     assert.deepEqual(readLapState(repo).lastFailingTests, ["a", "b"]);
// });

// test("test_same_names_in_another_order_are_the_same", () => {
//     const repo = createFolder();
//     storeFailingTests(repo, ["b", "a"]);
//     assert.equal(storeFailingTests(repo, ["a", "b"]).isSameAsLastRun, true);
// });

// test("test_other_names_are_not_the_same", () => {
//     const repo = createFolder();
//     storeFailingTests(repo, ["a"]);
//     assert.equal(storeFailingTests(repo, ["b"]).isSameAsLastRun, false);
// });

// test("test_program_prints_one_json_object", () => {
//     // Run the program in a repo with one failing test whose name holds a space.
//     const repo = createFolder();
//     writeFileSync(`${repo}/a.test.ts`, "\n");
//     const run = executeProgram(repo, [{ file: `${repo}/a.test.ts`, name: "a test" }]);
//     assert.equal(run.status, 0, run.stderr);
//     // The object holds the names, and the groups of chunks of test repair jobs.
//     const expectedJob = { sourcePath: `${repo}/a.test.ts`, testNames: ["a test"], fileSet: [`${repo}/a.test.ts`] };
//     assert.deepEqual(JSON.parse(run.stdout), { isSameAsLastRun: false, failingTests: ["a test"], groups: [[{ jobs: [expectedJob], fileSet: [`${repo}/a.test.ts`] }]] });
// });

// test("test_a_path_not_on_disk_stops_the_program_before_it_stores_anything", () => {
//     // The test file does not exist.
//     const repo = createFolder();
//     const run = executeProgram(repo, [{ file: `${repo}/none.test.ts`, name: "red" }]);
//     // The program fails, and the state file holds no failing tests.
//     assert.notEqual(run.status, 0);
//     assert.equal(readLapState(repo).lastFailingTests, undefined);
// });

// Out of use: the state holds no file hashes of the suite run, and no block remembers the result.
// test("test_a_passed_suite_stores_the_file_hashes", () => {
//     const repo = createFolder();
//     writeFileSync(`${repo}/a.ts`, "export {};\n");
//     const hashes = listFileHashes(repo);
//     const suiteRun = JSON.stringify({ kind: "suite", hasPassed: true, failingTests: [], note: "" });
//     const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(suiteRun)], { cwd: repo, encoding: "utf8" });
//     assert.equal(run.status, 0, run.stderr);
//     assert.equal(JSON.parse(run.stdout).block, SketchBlock.B_REMEMBER_TEST_SUITE_RESULT);
//     assert.deepEqual(readRunState(repo).suiteFileHashes, hashes);
//     assert.deepEqual(readRunState(repo).suiteFailKeys, []);
// });

test("test_a_passed_suite_gives_the_complete_block_and_stores_no_failure", () => {
    const repo = createFolder();
    writeFileSync(`${repo}/a.ts`, "export {};\n");
    const suiteRun = JSON.stringify({ kind: "suite", hasPassed: true, failingTests: [], note: "" });
    const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(suiteRun)], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).block, SketchBlock.B_RUN_IS_COMPLETE);
    assert.deepEqual(readRunState(repo).suiteFailKeys, []);
});

test("test_a_failed_suite_stores_its_key", () => {
    // the test name holds a space
    const repo = createFolder();
    writeFileSync(`${repo}/a.test.ts`, "\n");
    const failingTests = [{ file: `${repo}/a.test.ts`, name: "a test" }];
    const suiteRun = JSON.stringify({ kind: "suite", hasPassed: false, failingTests, note: "" });
    const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(suiteRun)], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const expectedJob = { sourcePath: `${repo}/a.test.ts`, testNames: ["a test"], fileSet: [`${repo}/a.test.ts`] };
    assert.deepEqual(JSON.parse(run.stdout), { block: SketchBlock.B_FIX_CODE_OF_FAILING_TESTS, groups: [[{ jobs: [expectedJob], fileSet: [`${repo}/a.test.ts`] }]], failingTests, note: "" });
    assert.deepEqual(readRunState(repo).suiteFailKeys, [formatFailingKey(failingTests)]);
});

test("test_the_same_failed_suite_again_gives_the_stop", () => {
    const repo = createFolder();
    const suiteRun = JSON.stringify({ kind: "suite", hasPassed: false, failingTests: [], note: "" });
    spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(suiteRun)], { cwd: repo, encoding: "utf8" });
    const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(suiteRun)], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).block, SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
    assert.equal(readRunState(repo).suiteFailKeys.length, 2);
});

test("test_a_failed_suite_with_no_test_name_gives_no_group", () => {
    const repo = createFolder();
    const suiteRun = JSON.stringify({ kind: "suite", hasPassed: false, failingTests: [], note: "" });
    const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(suiteRun)], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const answer = JSON.parse(run.stdout);
    assert.deepEqual([answer.block, answer.groups], [SketchBlock.B_FIX_CODE_OF_FAILING_TESTS, []]);
});

test("test_a_failing_test_with_no_file_gives_no_group", () => {
    const repo = createFolder();
    const suiteRun = JSON.stringify({ kind: "suite", hasPassed: false, failingTests: [{ file: "", name: "red" }], note: "" });
    const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(suiteRun)], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(JSON.parse(run.stdout).groups, []);
});

test("test_a_rerun_stores_its_key_and_keeps_the_suite_state", () => {
    const repo = createFolder();
    writeFileSync(`${repo}/a.test.ts`, "\n");
    const failingTests = [{ file: `${repo}/a.test.ts`, name: "red" }];
    const rerun = JSON.stringify({ kind: "rerun", hasPassed: false, failingTests, note: "" });
    const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(rerun)], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).block, SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
    const state = readRunState(repo);
    // assert.deepEqual([state.rerunFailKeys, state.suiteFailKeys, state.suiteFileHashes], [[formatFailingKey(failingTests)], [], undefined]);
    assert.deepEqual([state.rerunFailKeys, state.suiteFailKeys], [[formatFailingKey(failingTests)], []]);
});

test("test_a_rerun_with_no_failing_test_stores_no_key", () => {
    const repo = createFolder();
    const rerun = JSON.stringify({ kind: "rerun", hasPassed: true, failingTests: [], note: "" });
    const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(rerun)], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).block, SketchBlock.B_FAILING_TESTS_PASS_AGAIN);
    assert.deepEqual(readRunState(repo).rerunFailKeys, []);
});

test("test_a_failed_rerun_with_no_test_name_gets_a_fix_and_then_the_stop", () => {
    const repo = createFolder();
    const rerun = JSON.stringify({ kind: "rerun", hasPassed: false, failingTests: [], note: "" });
    const firstRun = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(rerun)], { cwd: repo, encoding: "utf8" });
    assert.equal(JSON.parse(firstRun.stdout).block, SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
    const secondRun = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(rerun)], { cwd: repo, encoding: "utf8" });
    assert.equal(JSON.parse(secondRun.stdout).block, SketchBlock.B_STOP_NO_TEST_REPAIRED);
});

test("test_a_path_not_on_disk_stops_the_program_before_it_stores_anything", () => {
    const repo = createFolder();
    const suiteRun = JSON.stringify({ kind: "suite", hasPassed: false, failingTests: [{ file: `${repo}/none.test.ts`, name: "red" }], note: "" });
    const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, writeRunFile(suiteRun)], { cwd: repo, encoding: "utf8" });
    assert.notEqual(run.status, 0);
    // assert.deepEqual([readRunState(repo).suiteFailKeys, readRunState(repo).suiteFileHashes], [[], undefined]);
    assert.deepEqual([readRunState(repo).suiteFailKeys, readRunState(repo).rerunFailKeys], [[], []]);
});
