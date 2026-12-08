import { test } from "node:test";
import { strict as assert } from "node:assert";
import { type SpawnSyncReturns } from "node:child_process";
import { existsSync } from "node:fs";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { commitAll, createRepo, listLeftForYouLines, readCommentLineCount, readGitOutput, readRepoFile, renameTexts, runBun, runReportThenRename } from "./renameDebtTestHelper.ts";

function makeRunWithOutput(stdout: string): SpawnSyncReturns<string> {
    return { stdout } as SpawnSyncReturns<string>;
}

// createRepo

function assertCreateRepoWritesTheTextOfAFile(): void {
    // Make a repo with one file.
    const repo = createRepo({ "a.ts": "const a = 1;\n" });
    // The file holds the same text.
    assert.equal(readRepoFile(repo, "a.ts"), "const a = 1;\n");
}

function assertCreateRepoMakesTheFolderOfANestedFile(): void {
    // Make a repo with a file two folders deep.
    const repo = createRepo({ "one/two/a.ts": "x\n" });
    // The file holds the text.
    assert.equal(readRepoFile(repo, "one/two/a.ts"), "x\n");
}

function assertCreateRepoMakesAGitRepo(): void {
    // Make a repo with no files.
    const repo = createRepo({});
    // The repo has a git folder.
    assert.equal(existsSync(`${repo}/.git`), true);
}

function assertCreateRepoWithNoFilesHoldsOnlyTheGitFolder(): void {
    // Make a repo with no files.
    const repo = createRepo({});
    // Git sees no file.
    assert.deepEqual(readGitOutput(repo, ["status", "--porcelain"]), []);
}

function assertCreateRepoSetsTheCommitUserName(): void {
    // Make a repo with no files.
    const repo = createRepo({});
    // The user name is test.
    assert.deepEqual(readGitOutput(repo, ["config", "user.name"]), ["test"]);
}

function assertCreateRepoGivesADifferentFolderEachTime(): void {
    // Make two repos.
    const firstRepo = createRepo({});
    const secondRepo = createRepo({});
    // The folders differ.
    assert.notEqual(firstRepo, secondRepo);
}

function assertCreateRepoFolderNameHasASpace(): void {
    // Make a repo with no files.
    const repo = createRepo({});
    // The folder name has the text "rename debt-" with a space.
    assert.ok(repo.includes("rename debt-"));
}

// runBun

function assertRunBunRunsTheScriptInTheRepoFolder(): void {
    // Make a repo with a script that prints its folder.
    const repo = createRepo({ "where.ts": "console.log(process.cwd());\n" });
    // Run the script.
    const run = runBun(repo, `${repo}/where.ts`);
    // The script printed the repo folder.
    assert.equal(run.stdout, `${repo}\n`);
}

function assertRunBunGivesStatusZeroForAScriptThatEnds(): void {
    // Make a repo with a script that does nothing.
    const repo = createRepo({ "quiet.ts": "export {};\n" });
    // Run the script.
    const run = runBun(repo, `${repo}/quiet.ts`);
    // The status is zero.
    assert.equal(run.status, 0);
}

function assertRunBunGivesAStatusThatIsNotZeroForAScriptThatThrows(): void {
    // Make a repo with a script that throws.
    const repo = createRepo({ "boom.ts": "throw new Error(\"boom\");\n" });
    // Run the script.
    const run = runBun(repo, `${repo}/boom.ts`);
    // The status is not zero and the error text is in stderr.
    assert.notEqual(run.status, 0);
    assert.ok(run.stderr.includes("boom"));
}

// runReportThenRename

function assertRunReportThenRenameRenamesTheBadFileName(): void {
    // Make a repo with one file that has a bad name.
    const repo = createRepo({ "a-b.ts": "export const a = 1;\n" });
    // Run the report, then the rename.
    const run = runReportThenRename(repo);
    // The rename ended well and the file has the new name.
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(`${repo}/aB.ts`), true);
    assert.equal(existsSync(`${repo}/a-b.ts`), false);
}

function assertRunReportThenRenameRemovesTheLog(): void {
    // Make a repo with one file that has a bad name.
    const repo = createRepo({ "a-b.ts": "export const a = 1;\n" });
    // Run the report, then the rename.
    runReportThenRename(repo);
    // The log file is gone.
    assert.equal(existsSync(readDebtPaths(repo).logPath), false);
}

function assertRunReportThenRenameGivesAStatusThatIsNotZeroForAGoodName(): void {
    // Make a repo with one file that has a good name.
    const repo = createRepo({ "goodName.ts": "export const a = 1;\n" });
    // Run the report, then the rename.
    const run = runReportThenRename(repo);
    // The rename did not end well.
    assert.notEqual(run.status, 0);
}

// readRepoFile

function assertReadRepoFileReadsTheTextOfAFile(): void {
    // Make a repo with one file.
    const repo = createRepo({ "a.txt": "hello\nworld\n" });
    // The text comes back with the line breaks.
    assert.equal(readRepoFile(repo, "a.txt"), "hello\nworld\n");
}

function assertReadRepoFileReadsAnEmptyFile(): void {
    // Make a repo with an empty file.
    const repo = createRepo({ "empty.txt": "" });
    // The text is empty.
    assert.equal(readRepoFile(repo, "empty.txt"), "");
}

function assertReadRepoFileThrowsForAFileThatDoesNotExist(): void {
    // Make a repo with no files.
    const repo = createRepo({});
    // Reading a missing file throws.
    assert.throws(readRepoFile.bind(null, repo, "missing.txt"), /ENOENT/);
}

// readGitOutput

function assertReadGitOutputGivesTheLinesOfTheOutput(): void {
    // Make a repo, then ask git if it is a work tree.
    const repo = createRepo({});
    const lines = readGitOutput(repo, ["rev-parse", "--is-inside-work-tree"]);
    // The output is one line.
    assert.deepEqual(lines, ["true"]);
}

function assertReadGitOutputGivesNoLinesForNoOutput(): void {
    // Make a repo with no files, then ask git for the status.
    const repo = createRepo({});
    const lines = readGitOutput(repo, ["status", "--porcelain"]);
    // The list is empty and holds no empty line.
    assert.deepEqual(lines, []);
}

function assertReadGitOutputSortsTheLines(): void {
    // Make a repo, then ask git for its settings. Git writes core.repositoryformatversion first.
    const repo = createRepo({});
    const lines = readGitOutput(repo, ["config", "--local", "--list"]);
    // The first line is the one that sorts first.
    assert.equal(lines[0], "core.bare=false");
    assert.deepEqual(lines, [...lines].sort());
}

function assertReadGitOutputThrowsForAGitCommandThatFails(): void {
    // Make a repo with no files.
    const repo = createRepo({});
    // A git command that does not exist throws.
    assert.throws(readGitOutput.bind(null, repo, ["not-a-git-command"]));
}

// commitAll

function assertCommitAllMakesOneCommitWithTheMessageFiles(): void {
    // Make a repo with one file, then commit.
    const repo = createRepo({ "a.ts": "x\n" });
    commitAll(repo);
    // The log has one commit with the message files.
    assert.deepEqual(readGitOutput(repo, ["log", "--format=%s"]), ["files"]);
}

function assertCommitAllLeavesNoChangeInTheRepo(): void {
    // Make a repo with one file, then commit.
    const repo = createRepo({ "a.ts": "x\n" });
    commitAll(repo);
    // Git sees no change.
    assert.deepEqual(readGitOutput(repo, ["status", "--porcelain"]), []);
}

function assertCommitAllCommitsAFileInAFolder(): void {
    // Make a repo with a file in a folder, then commit.
    const repo = createRepo({ "sub/a.ts": "x\n" });
    commitAll(repo);
    // The commit holds the file.
    assert.deepEqual(readGitOutput(repo, ["ls-tree", "-r", "--name-only", "HEAD"]), ["sub/a.ts"]);
}

function assertCommitAllThrowsForARepoWithNoFiles(): void {
    // Make a repo with no files.
    const repo = createRepo({});
    // There is nothing to commit, so the commit throws.
    assert.throws(commitAll.bind(null, repo));
}

// renameTexts

function assertRenameTextsRenamesBothDefaultFiles(): void {
    // Run the rename on a repo with only the default files.
    const { repo } = renameTexts({});
    // Both files have the new name.
    assert.equal(existsSync(`${repo}/aB.ts`), true);
    assert.equal(existsSync(`${repo}/tests/cD.ts`), true);
}

function assertRenameTextsGivesARunThatEndedWell(): void {
    // Run the rename on a repo with only the default files.
    const { run } = renameTexts({});
    // The status is zero.
    assert.equal(run.status, 0);
}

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

// readCommentLineCount

function assertReadCommentLineCountReadsASingleDigit(): void {
    // Make a run with a count of 7.
    const run = makeRunWithOutput("comment lines with an old name: 7\n");
    // The count is 7.
    assert.equal(readCommentLineCount(run), 7);
}

function assertReadCommentLineCountReadsMoreThanOneDigit(): void {
    // Make a run with a count of 120 after other lines.
    const run = makeRunWithOutput("renamed: 2\ncomment lines with an old name: 120\n");
    // The count is 120.
    assert.equal(readCommentLineCount(run), 120);
}

function assertReadCommentLineCountReadsZero(): void {
    // Make a run with a count of 0.
    const run = makeRunWithOutput("comment lines with an old name: 0\n");
    // The count is 0.
    assert.equal(readCommentLineCount(run), 0);
}

function assertReadCommentLineCountThrowsWhenTheLineIsMissing(): void {
    // Make a run with no count line.
    const run = makeRunWithOutput("nothing here\n");
    // Reading the count throws.
    assert.throws(readCommentLineCount.bind(null, run), TypeError);
}

function assertReadCommentLineCountReadsTheCountOfARealRun(): void {
    // Run the rename with a markdown file that names a-b.ts.
    const { run } = renameTexts({ "README.md": `run ./a-b.ts\n` });
    // The markdown line is counted.
    assert.equal(readCommentLineCount(run), 1);
}

// listLeftForYouLines

function assertListLeftForYouLinesKeepsOnlyThoseLinesInOrder(): void {
    // Make a run with two left-for-you lines and one other line.
    const run = makeRunWithOutput("left for you: a.ts:1\nother\nleft for you: b.ts:2\n");
    // Only the two lines come back, in the same order.
    assert.deepEqual(listLeftForYouLines(run), ["left for you: a.ts:1", "left for you: b.ts:2"]);
}

function assertListLeftForYouLinesGivesNoLinesWhenNoneMatch(): void {
    // Make a run with no left-for-you line.
    const run = makeRunWithOutput("renamed: 2\n");
    // The list is empty.
    assert.deepEqual(listLeftForYouLines(run), []);
}

function assertListLeftForYouLinesGivesNoLinesForEmptyOutput(): void {
    // Make a run with no output.
    const run = makeRunWithOutput("");
    // The list is empty.
    assert.deepEqual(listLeftForYouLines(run), []);
}

function assertListLeftForYouLinesSkipsALineThatDoesNotStartWithTheText(): void {
    // Make a run with the text in the middle of a line and after a space.
    const run = makeRunWithOutput("note left for you: a\n left for you: b\n");
    // No line comes back.
    assert.deepEqual(listLeftForYouLines(run), []);
}

function assertListLeftForYouLinesListsTheLineOfARealRun(): void {
    // Run the rename with a live line that names no renamed file.
    const { run } = renameTexts({ "user.ts": `const path = "./nowhere/a-b.ts";\n` });
    // One line is left for the user.
    assert.equal(listLeftForYouLines(run).length, 1);
}

test("test_create_repo_writes_the_text_of_a_file", assertCreateRepoWritesTheTextOfAFile);

test("test_create_repo_makes_the_folder_of_a_nested_file", assertCreateRepoMakesTheFolderOfANestedFile);

test("test_create_repo_makes_a_git_repo", assertCreateRepoMakesAGitRepo);

test("test_create_repo_with_no_files_holds_only_the_git_folder", assertCreateRepoWithNoFilesHoldsOnlyTheGitFolder);

test("test_create_repo_sets_the_commit_user_name", assertCreateRepoSetsTheCommitUserName);

test("test_create_repo_gives_a_different_folder_each_time", assertCreateRepoGivesADifferentFolderEachTime);

test("test_create_repo_folder_name_has_a_space", assertCreateRepoFolderNameHasASpace);

test("test_run_bun_runs_the_script_in_the_repo_folder", assertRunBunRunsTheScriptInTheRepoFolder);

test("test_run_bun_gives_status_zero_for_a_script_that_ends", assertRunBunGivesStatusZeroForAScriptThatEnds);

test("test_run_bun_gives_a_status_that_is_not_zero_for_a_script_that_throws", assertRunBunGivesAStatusThatIsNotZeroForAScriptThatThrows);

test("test_run_report_then_rename_renames_the_bad_file_name", assertRunReportThenRenameRenamesTheBadFileName);

test("test_run_report_then_rename_removes_the_log", assertRunReportThenRenameRemovesTheLog);

test("test_run_report_then_rename_gives_a_status_that_is_not_zero_for_a_good_name", assertRunReportThenRenameGivesAStatusThatIsNotZeroForAGoodName);

test("test_read_repo_file_reads_the_text_of_a_file", assertReadRepoFileReadsTheTextOfAFile);

test("test_read_repo_file_reads_an_empty_file", assertReadRepoFileReadsAnEmptyFile);

test("test_read_repo_file_throws_for_a_file_that_does_not_exist", assertReadRepoFileThrowsForAFileThatDoesNotExist);

test("test_read_git_output_gives_the_lines_of_the_output", assertReadGitOutputGivesTheLinesOfTheOutput);

test("test_read_git_output_gives_no_lines_for_no_output", assertReadGitOutputGivesNoLinesForNoOutput);

test("test_read_git_output_sorts_the_lines", assertReadGitOutputSortsTheLines);

test("test_read_git_output_throws_for_a_git_command_that_fails", assertReadGitOutputThrowsForAGitCommandThatFails);

test("test_commit_all_makes_one_commit_with_the_message_files", assertCommitAllMakesOneCommitWithTheMessageFiles);

test("test_commit_all_leaves_no_change_in_the_repo", assertCommitAllLeavesNoChangeInTheRepo);

test("test_commit_all_commits_a_file_in_a_folder", assertCommitAllCommitsAFileInAFolder);

test("test_commit_all_throws_for_a_repo_with_no_files", assertCommitAllThrowsForARepoWithNoFiles);

test("test_rename_texts_renames_both_default_files", assertRenameTextsRenamesBothDefaultFiles);

test("test_rename_texts_gives_a_run_that_ended_well", assertRenameTextsGivesARunThatEndedWell);

test("test_rename_texts_changes_the_name_in_an_extra_file", assertRenameTextsChangesTheNameInAnExtraFile);

test("test_rename_texts_keeps_the_text_of_a_file_that_replaces_a_default_file", assertRenameTextsKeepsTheTextOfAFileThatReplacesADefaultFile);

test("test_read_comment_line_count_reads_a_single_digit", assertReadCommentLineCountReadsASingleDigit);

test("test_read_comment_line_count_reads_more_than_one_digit", assertReadCommentLineCountReadsMoreThanOneDigit);

test("test_read_comment_line_count_reads_zero", assertReadCommentLineCountReadsZero);

test("test_read_comment_line_count_throws_when_the_line_is_missing", assertReadCommentLineCountThrowsWhenTheLineIsMissing);

test("test_read_comment_line_count_reads_the_count_of_a_real_run", assertReadCommentLineCountReadsTheCountOfARealRun);

test("test_list_left_for_you_lines_keeps_only_those_lines_in_order", assertListLeftForYouLinesKeepsOnlyThoseLinesInOrder);

test("test_list_left_for_you_lines_gives_no_lines_when_none_match", assertListLeftForYouLinesGivesNoLinesWhenNoneMatch);

test("test_list_left_for_you_lines_gives_no_lines_for_empty_output", assertListLeftForYouLinesGivesNoLinesForEmptyOutput);

test("test_list_left_for_you_lines_skips_a_line_that_does_not_start_with_the_text", assertListLeftForYouLinesSkipsALineThatDoesNotStartWithTheText);

test("test_list_left_for_you_lines_lists_the_line_of_a_real_run", assertListLeftForYouLinesListsTheLineOfARealRun);
