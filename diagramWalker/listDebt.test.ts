import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRepoWithFiles, executeDebtCommand } from "./debtCommandsTestHelpers.ts";

const unusedImportSource = "import os\n\n\ndef get_value():\n    return 1\n";

test("test_findDebtLog_changes_no_file_without_fix", () => {
    const repoFolder = createRepoWithFiles({ "subject.py": unusedImportSource });
    executeDebtCommand("findDebtLog.ts", [repoFolder]);
    expect(readFileSync(join(repoFolder, "subject.py"), "utf8")).toBe(unusedImportSource);
}, 120000);

test("test_findDebtLog_with_fix_repairs_the_files", () => {
    const repoFolder = createRepoWithFiles({ "subject.py": unusedImportSource });
    const run = executeDebtCommand("findDebtLog.ts", [repoFolder, "fix"]);
    expect(run.status).toBe(0);
    expect(readFileSync(join(repoFolder, "subject.py"), "utf8")).not.toContain("import os");
}, 120000);

// Turned off with listDebt.ts: listDebtItems.test.ts and debtCommands.test.ts test the lines of the skill code now.
// import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { spawnSync } from "node:child_process";
// import { mkdtempSync, writeFileSync } from "node:fs";
// import { tmpdir } from "node:os";
// import { join } from "node:path";
// import { listDebtLines } from "./listDebt.ts";
//
// test("test_debt_lines_hold_the_path_and_the_rule_message_with_no_line_number", () => {
//     const details = { "/r/a.ts": { eslintLines: [3], eslintMessages: [{ line: 3, column: 1, message: "Name needs a verb" }], longCommentLines: [], lineCount: 10, missingTest: false } };
//     const log = { files: { "/r/a.ts": 1 }, total: 1, details };
//     assert.deepEqual(listDebtLines(log, 150), ["/r/a.ts: Name needs a verb"]);
// });
//
// test("test_debt_lines_are_the_same_when_only_the_line_numbers_shift", () => {
//     // The same debt, once on line 3 and once on line 9: the lines are the same.
//     const buildLog = (line: number) => {
//         const messages = [{ line, column: 1, message: "Name needs a verb" }];
//         const details = { "/r/a.ts": { eslintLines: [line], eslintMessages: messages, longCommentLines: [line + 1], lineCount: 20, missingTest: false } };
//         return { files: { "/r/a.ts": 2 }, total: 2, details };
//     };
//     assert.deepEqual(listDebtLines(buildLog(9), 150), listDebtLines(buildLog(3), 150));
// });
//
// test("test_debt_lines_say_missing_test_file_for_a_file_with_no_test_file", () => {
//     const details = { "/r/a.ts": { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 10, missingTest: true } };
//     assert.deepEqual(listDebtLines({ files: { "/r/a.ts": 1 }, total: 1, details }, 150), ["/r/a.ts: missing test file"]);
// });
//
// test("test_debt_lines_hold_each_long_comment_line", () => {
//     const details = { "/r/a.ts": { eslintLines: [], eslintMessages: [], longCommentLines: [7, 9], lineCount: 10, missingTest: false } };
//     assert.deepEqual(listDebtLines({ files: { "/r/a.ts": 2 }, total: 2, details }, 150), ["/r/a.ts: comment is too long", "/r/a.ts: comment is too long"]);
// });
//
// test("test_debt_lines_are_empty_for_a_log_with_no_debt", () => {
//     const details = { "/r/a.ts": { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 10, missingTest: false } };
//     assert.deepEqual(listDebtLines({ files: { "/r/a.ts": 0 }, total: 0, details }, 150), []);
// });
//
// test("test_debt_lines_throw_for_a_file_with_a_debt_count_and_no_line", () => {
//     const details = { "/r/a.ts": { eslintLines: [3], longCommentLines: [], lineCount: 10, missingTest: false } };
//     function listLinesOfBadLog(): void {
//         listDebtLines({ files: { "/r/a.ts": 1 }, total: 1, details }, 150);
//     }
//     assert.throws(listLinesOfBadLog, /holds no line/);
// });
//
// test("test_list_debt_program_prints_the_debt_of_a_real_repo_and_nothing_for_a_clean_repo", { timeout: 120000 }, () => {
//     const repo = mkdtempSync(join(tmpdir(), "debt-repo-"));
//     spawnSync("git", ["init", "-q"], { cwd: repo });
//     writeFileSync(join(repo, "README.md"), "clean\n");
//     spawnSync("git", ["add", "README.md"], { cwd: repo });
//     const clean = spawnSync("bun", [join(import.meta.dirname, "listDebt.ts"), repo], { encoding: "utf8" });
//     assert.deepEqual([clean.status, clean.stdout], [0, ""]);
//     writeFileSync(join(repo, "a.ts"), "export const value = 1;\n");
//     spawnSync("git", ["add", "a.ts"], { cwd: repo });
//     const dirty = spawnSync("bun", [join(import.meta.dirname, "listDebt.ts"), repo], { encoding: "utf8" });
//     assert.equal(dirty.status, 0, dirty.stderr);
//     assert.match(dirty.stdout, /a\.ts: missing test file/);
// });
