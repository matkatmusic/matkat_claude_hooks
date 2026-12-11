import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createFolder, getMaxFileLines, writeDebtLog } from "./skillBodyTestHelper.ts";

// function readLog(logPath: string): { files: Record<string, number>; total: number; details: Record<string, { eslintLines: number[]; eslintMessages: string[]; longCommentLines: number[]; lineCount: number; missingTest: boolean }> } {
//     return JSON.parse(readFileSync(logPath, "utf8"));
// }

// writeDebtLog

// function assertWriteDebtLogWritesEachSourceFile(): void {
//     // Make a folder, then write a log for one short path and one long path.
//     const repo = createFolder();
//     writeDebtLog(repo, `${repo}/log.json`, ["short.ts"], ["long.ts"]);
//     // Both source files hold the text x.
//     assert.equal(readFileSync(`${repo}/short.ts`, "utf8"), "x\n");
//     assert.equal(readFileSync(`${repo}/long.ts`, "utf8"), "x\n");
// }

// function assertWriteDebtLogGivesEachPathOneItem(): void {
//     // Make a folder, then write a log for one short path and one long path.
//     const repo = createFolder();
//     writeDebtLog(repo, `${repo}/log.json`, ["short.ts"], ["long.ts"]);
//     // Each path has one item in the log.
//     assert.deepEqual(readLog(`${repo}/log.json`).files, { "short.ts": 1, "long.ts": 1 });
// }

// function assertWriteDebtLogTotalIsTheNumberOfPaths(): void {
//     // Make a folder, then write a log for two short paths and one long path.
//     const repo = createFolder();
//     writeDebtLog(repo, `${repo}/log.json`, ["a.ts", "b.ts"], ["long.ts"]);
//     // The total is 3.
//     assert.equal(readLog(`${repo}/log.json`).total, 3);
// }

// function assertWriteDebtLogGivesAShortPathALineCountOfTen(): void {
//     // Make a folder, then write a log for one short path.
//     const repo = createFolder();
//     writeDebtLog(repo, `${repo}/log.json`, ["short.ts"], []);
//     // The line count is 10.
//     assert.equal(readLog(`${repo}/log.json`).details["short.ts"].lineCount, 10);
// }

// function assertWriteDebtLogGivesALongPathOneLineMoreThanTheLimit(): void {
//     // Make a folder, then write a log for one long path.
//     const repo = createFolder();
//     writeDebtLog(repo, `${repo}/log.json`, [], ["long.ts"]);
//     // The line count is one more than the limit.
//     assert.equal(readLog(`${repo}/log.json`).details["long.ts"].lineCount, getMaxFileLines() + 1);
// }

// function assertWriteDebtLogGivesEachPathOneEslintLineAndNoMissingTest(): void {
//     // Make a folder, then write a log for one short path.
//     const repo = createFolder();
//     writeDebtLog(repo, `${repo}/log.json`, ["short.ts"], []);
//     // The detail has one eslint line and holds no missing test.
//     const detail = readLog(`${repo}/log.json`).details["short.ts"];
//     assert.deepEqual(detail.eslintLines, [1]);
//     assert.equal(detail.missingTest, false);
// }

// function assertWriteDebtLogWithNoPathsWritesAnEmptyLog(): void {
//     // Make a folder, then write a log for no paths.
//     const repo = createFolder();
//     writeDebtLog(repo, `${repo}/log.json`, [], []);
//     // The log has no file, a total of 0, and no detail.
//     assert.deepEqual(readLog(`${repo}/log.json`), { files: {}, total: 0, details: {} });
// }

// function assertWriteDebtLogThrowsForAPathInAFolderThatDoesNotExist(): void {
//     // Make a folder.
//     const repo = createFolder();
//     // A path in a missing folder throws.
//     assert.throws(writeDebtLog.bind(null, repo, `${repo}/log.json`, ["missing/a.ts"], []), /ENOENT/);
// }

// test("test_write_debt_log_writes_each_source_file", assertWriteDebtLogWritesEachSourceFile);

// test("test_write_debt_log_gives_each_path_one_item", assertWriteDebtLogGivesEachPathOneItem);

// test("test_write_debt_log_total_is_the_number_of_paths", assertWriteDebtLogTotalIsTheNumberOfPaths);

// test("test_write_debt_log_gives_a_short_path_a_line_count_of_ten", assertWriteDebtLogGivesAShortPathALineCountOfTen);

// test("test_write_debt_log_gives_a_long_path_one_line_more_than_the_limit", assertWriteDebtLogGivesALongPathOneLineMoreThanTheLimit);

// test("test_write_debt_log_gives_each_path_one_eslint_line_and_no_missing_test", assertWriteDebtLogGivesEachPathOneEslintLineAndNoMissingTest);

// test("test_write_debt_log_with_no_paths_writes_an_empty_log", assertWriteDebtLogWithNoPathsWritesAnEmptyLog);

// test("test_write_debt_log_throws_for_a_path_in_a_folder_that_does_not_exist", assertWriteDebtLogThrowsForAPathInAFolderThatDoesNotExist);
