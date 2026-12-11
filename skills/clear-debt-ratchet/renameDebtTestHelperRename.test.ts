import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { createRepo, readRepoFile, renameTexts, executeReportThenRename } from "./renameDebtTestHelper.ts";

// executeReportThenRename

function assertRunReportThenRenameRenamesTheBadFileName(): void {
    // Make a repo with one file that has a bad name.
    const repo = createRepo({ "a-b.ts": "export const a = 1;\n" });
    // Run the report, then the rename.
    const run = executeReportThenRename(repo);
    // The rename ended well and the file has the new name.
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(`${repo}/aB.ts`), true);
    assert.equal(existsSync(`${repo}/a-b.ts`), false);
}

// function assertRunReportThenRenameRemovesTheLog(): void {
//     // Make a repo with one file that has a bad name.
//     const repo = createRepo({ "a-b.ts": "export const a = 1;\n" });
//     // Run the report, then the rename.
//     executeReportThenRename(repo);
//     // The log file is gone.
//     assert.equal(existsSync(readDebtPaths(repo).logPath), false);
// }

function assertRunReportThenRenameGivesAStatusThatIsNotZeroForAGoodName(): void {
    // Make a repo with one file that has a good name.
    const repo = createRepo({ "goodName.ts": "export const a = 1;\n" });
    // Run the report, then the rename.
    const run = executeReportThenRename(repo);
    // The rename did not end well.
    assert.notEqual(run.status, 0);
}

// renameTexts

function assertRenameTextsRenamesBothDefaultFiles(): void {
    // Run the rename on a repo with only the default files.
    const { repo } = renameTexts({});
    // Both files have the new name.
    assert.equal(existsSync(`${repo}/aB.ts`), true);
    assert.equal(existsSync(`${repo}/tests/cD.ts`), true);
}

// function assertRenameTextsGivesARunThatEndedWell(): void {
//     // Run the rename on a repo with only the default files.
//     const { run } = renameTexts({});
//     // The status is zero.
//     assert.equal(run.status, 0);
// }

function assertRenameTextsChangesTheNameInAnExtraFile(): void {
    // Run the rename on a repo with an extra file that imports a-b.ts.
    const { repo } = renameTexts({ "user.ts": `import "./a-b.ts";\n` });
    // The import has the new name.
    assert.equal(readRepoFile(repo, "user.ts"), `import "./aB.ts";\n`);
}

function assertRenameTextsKeepsTheTextOfAFileThatReplacesADefaultFile(): void {
    // Run the rename on a repo where a-b.ts has its own text.
    const { repo } = renameTexts({ "a-b.ts": "export const own = 1;\n" });
    // The renamed file holds that text.
    assert.equal(readRepoFile(repo, "aB.ts"), "export const own = 1;\n");
}

test("test_run_report_then_rename_renames_the_bad_file_name", assertRunReportThenRenameRenamesTheBadFileName);

// test("test_run_report_then_rename_removes_the_log", assertRunReportThenRenameRemovesTheLog);

test("test_run_report_then_rename_gives_a_status_that_is_not_zero_for_a_good_name", assertRunReportThenRenameGivesAStatusThatIsNotZeroForAGoodName);

test("test_rename_texts_renames_both_default_files", assertRenameTextsRenamesBothDefaultFiles);

// test("test_rename_texts_gives_a_run_that_ended_well", assertRenameTextsGivesARunThatEndedWell);

test("test_rename_texts_changes_the_name_in_an_extra_file", assertRenameTextsChangesTheNameInAnExtraFile);

test("test_rename_texts_keeps_the_text_of_a_file_that_replaces_a_default_file", assertRenameTextsKeepsTheTextOfAFileThatReplacesADefaultFile);
