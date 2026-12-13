#!/usr/bin/env bun
// splitLongTestFiles cuts a long test file between two tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { splitLongTestFiles } from "./splitLongTestFiles.ts";
import { addTestSplits, splitLongTestFiles } from "./splitLongTestFiles.ts";
import { createSplitRepo, formatFunctions } from "./splitTestHelper.ts";
import { executeSplit } from "./splitLongFilesTestHelpers.ts";
import { assertEachTestFileRuns, formatBigTest, formatTest, formatTestFile, formatTests, readText } from "./splitLongTestFilesTestHelpers.ts";

test("test_a_long_test_file_is_split_until_each_part_fits", { timeout: 60000 }, () => {
    const repo = createSplitRepo({ "a.ts": formatFunctions(1, 8), "a.test.ts": formatTestFile(formatTests("getValue1", 14)) });
    const report = splitLongTestFiles(repo, [`${repo}/a.test.ts`], 20);
    assert.deepEqual(report.longFiles, []);
    assertEachTestFileRuns(repo, ["a.test.ts", ...report.newFiles], 20, 14);
});

test("test_one_test_over_the_limit_stays_and_is_reported", { timeout: 60000 }, () => {
    const tests = [formatBigTest("getValue1"), formatTest("getValue1", "small")];
    const repo = createSplitRepo({ "a.ts": formatFunctions(1, 8), "a.test.ts": formatTestFile(tests) });
    const report = splitLongTestFiles(repo, [`${repo}/a.test.ts`], 20);
    assert.deepEqual(report.longFiles, [`${repo}/a.test.ts`]);
    assert.deepEqual(report.newFiles, [`${repo}/aPart2.test.ts`]);
});

test("test_a_last_test_over_the_limit_moves_and_the_new_file_is_reported", { timeout: 60000 }, () => {
    const tests = [formatTest("getValue1", "small"), formatBigTest("getValue1")];
    const repo = createSplitRepo({ "a.ts": formatFunctions(1, 8), "a.test.ts": formatTestFile(tests) });
    const report = splitLongTestFiles(repo, [`${repo}/a.test.ts`], 20);
    assert.deepEqual(report.longFiles, [`${repo}/aPart2.test.ts`]);
});

test("test_tests_that_need_the_old_test_file_stay_and_are_reported", { timeout: 60000 }, () => {
    const text = formatTestFile(["const ONE = 1;\n", ...formatTests("ONE + getValue1", 8)]);
    const repo = createSplitRepo({ "a.ts": formatFunctions(1, 8), "a.test.ts": text });
    const report = splitLongTestFiles(repo, [`${repo}/a.test.ts`], 20);
    assert.deepEqual(report, { newFiles: [], splitFiles: [], longFiles: [`${repo}/a.test.ts`] });
    assert.equal(readText(repo, "a.test.ts"), text);
});

// aPart2.ts is the new source file, so the test part is aPart3.
test("test_the_old_test_file_is_split_when_all_its_tests_stay", { timeout: 60000 }, async () => {
    const files = { "a.ts": formatFunctions(3, 8), "a.test.ts": formatTestFile(formatTests("getValue1", 6)) };
    const { repo, report } = await executeSplit(files, ["a.ts"], 20);
    assert.deepEqual(report, { newFiles: [`${repo}/aPart2.ts`, `${repo}/aPart3.test.ts`], leftFiles: [] });
    assertEachTestFileRuns(repo, ["a.test.ts", "aPart3.test.ts"], 20, 6);
});

test("test_a_long_test_file_of_the_lap_gets_no_helper_after_its_split", { timeout: 60000 }, async () => {
    const files = { "a.ts": formatFunctions(1, 8), "a.test.ts": formatTestFile(formatTests("getValue1", 6)) };
    const { repo, report } = await executeSplit(files, ["a.test.ts"], 20);
    assert.deepEqual(report, { newFiles: [`${repo}/aPart2.test.ts`], leftFiles: [] });
});

test("test_a_long_new_test_file_of_a_cut_is_split_too", { timeout: 60000 }, async () => {
    const files = { "a.ts": formatFunctions(3, 8), "a.test.ts": formatTestFile([formatTest("getValue1", "kept"), ...formatTests("getValue3", 6)]) };
    const { repo, report } = await executeSplit(files, ["a.ts"], 20);
    assert.deepEqual(report.leftFiles, []);
    assertEachTestFileRuns(repo, ["a.test.ts", "aPart2.test.ts", "aPart3.test.ts"], 20, 7);
});

test("test_a_long_python_test_file_is_left_for_the_split_helper", { timeout: 60000 }, () => {
    // a lap file a.py with a long test_a.py
    const text = "test(\"t_n1\", print)\n".repeat(30);
    const repo = createSplitRepo({ "a.py": "def get_value():\n    return 1\n", "test_a.py": text });
    // test_a.py is unchanged and is in leftFiles
    const report = { newFiles: [], leftFiles: [] };
    const assertLeftForHelper = () => assert.deepEqual(addTestSplits(repo, report, [`${repo}/a.py`], 20).leftFiles, [`${repo}/test_a.py`]);
    assert.doesNotThrow(assertLeftForHelper);
    assert.equal(readText(repo, "test_a.py"), text);
});
