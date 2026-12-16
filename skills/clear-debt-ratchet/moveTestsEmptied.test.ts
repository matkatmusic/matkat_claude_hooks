#!/usr/bin/env bun
// The old rule removed an emptied test file. The user ruled on 2026-12-15 that the old test file stays.
// import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { existsSync, readFileSync } from "node:fs";
// import { splitLongFiles } from "./splitLongFiles.ts";
// import { createSplitRepo, formatFunctions } from "./splitTestHelper.ts";
// import { formatNameTests } from "./moveTestsAfterCutsTestHelpers.ts";
// // import { resetTestChanges } from "./testGuardPart4.ts";
// import { getTestSnapshotPath } from "./lapState.ts";
// import { listTestLosses } from "./testLosses.ts";
//
// // All tests of Part2 move on to Part3.
// test("test_a_middle_part_leaves_no_empty_test_file", { timeout: 60000 }, () => {
//     const repo = createSplitRepo({ "a.ts": formatFunctions(13, 14), "a.test.ts": formatNameTests(["getValue1", "getValue13"]) });
//     const report = splitLongFiles(repo, [`${repo}/a.ts`], 80);
//     assert.equal(existsSync(`${repo}/aPart2.test.ts`), false);
//     assert.ok(readFileSync(`${repo}/aPart3.test.ts`, "utf8").includes("t_getValue13"));
//     assert.deepEqual(report.leftFiles, []);
// });
//
// test("test_the_test_guard_accepts_a_removed_test_file", { timeout: 60000 }, async () => {
//     // executeSplit saves the test texts from before, as a run does
//     const files = { "a.ts": formatFunctions(13, 14), "a.test.ts": formatNameTests(["getValue13"]) };
//     const { repo } = await executeSplit(files, ["a.ts"], 80);
//     // assert.deepEqual(resetTestChanges(repo), []);
//     assert.deepEqual(listTestLosses(repo, getTestSnapshotPath(repo)), []);
//     assert.equal(existsSync(`${repo}/a.test.ts`), false);
// });
//
// test("test_a_removed_test_file_of_the_lap_gets_no_helper",{ timeout: 60000 }, () => {
//     // each test of the long test file checks getValue13, which moves
//     const names = Array<string>(30).fill("getValue13");
//     const repo = createSplitRepo({ "a.ts": formatFunctions(13, 14), "a.test.ts": formatNameTests(names).replace(names.join(", "), "getValue13") });
//     const report = splitLongFiles(repo, [`${repo}/a.test.ts`, `${repo}/a.ts`], 80);
//     assert.equal(existsSync(`${repo}/a.test.ts`), false);
//     assert.deepEqual(report.leftFiles, []);
// });
