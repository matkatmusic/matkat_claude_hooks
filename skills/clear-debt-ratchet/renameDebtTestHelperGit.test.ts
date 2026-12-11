import { test } from "node:test";
import { strict as assert } from "node:assert";
import { addAllFilesInCommit, createRepo, readGitOutput, readRepoFile } from "./renameDebtTestHelper.ts";

// readRepoFile

// function assertReadRepoFileReadsTheTextOfAFile(): void {
//     // Make a repo with one file.
//     const repo = createRepo({ "a.txt": "hello\nworld\n" });
//     // The text comes back with the line breaks.
//     assert.equal(readRepoFile(repo, "a.txt"), "hello\nworld\n");
// }

// function assertReadRepoFileReadsAnEmptyFile(): void {
//     // Make a repo with an empty file.
//     const repo = createRepo({ "empty.txt": "" });
//     // The text is empty.
//     assert.equal(readRepoFile(repo, "empty.txt"), "");
// }

// function assertReadRepoFileThrowsForAFileThatDoesNotExist(): void {
//     // Make a repo with no files.
//     const repo = createRepo({});
//     // Reading a missing file throws.
//     assert.throws(readRepoFile.bind(null, repo, "missing.txt"), /ENOENT/);
// }

// readGitOutput

// function assertReadGitOutputGivesTheLinesOfTheOutput(): void {
//     // Make a repo, then ask git if it is a work tree.
//     const repo = createRepo({});
//     const lines = readGitOutput(repo, ["rev-parse", "--is-inside-work-tree"]);
//     // The output is one line.
//     assert.deepEqual(lines, ["true"]);
// }

// function assertReadGitOutputGivesNoLinesForNoOutput(): void {
//     // Make a repo with no files, then ask git for the status.
//     const repo = createRepo({});
//     const lines = readGitOutput(repo, ["status", "--porcelain"]);
//     // The list is empty and holds no empty line.
//     assert.deepEqual(lines, []);
// }

// function assertReadGitOutputSortsTheLines(): void {
//     // Make a repo, then ask git for its settings. Git writes core.repositoryformatversion first.
//     const repo = createRepo({});
//     const lines = readGitOutput(repo, ["config", "--local", "--list"]);
//     // The first line is the one that sorts first.
//     assert.equal(lines[0], "core.bare=false");
//     assert.deepEqual(lines, [...lines].sort());
// }

// function assertReadGitOutputThrowsForAGitCommandThatFails(): void {
//     // Make a repo with no files.
//     const repo = createRepo({});
//     // A git command that does not exist throws.
//     assert.throws(readGitOutput.bind(null, repo, ["not-a-git-command"]));
// }

// addAllFilesInCommit

// function assertCommitAllMakesOneCommitWithTheMessageFiles(): void {
//     // Make a repo with one file, then commit.
//     const repo = createRepo({ "a.ts": "x\n" });
//     addAllFilesInCommit(repo);
//     // The log has one commit with the message files.
//     assert.deepEqual(readGitOutput(repo, ["log", "--format=%s"]), ["files"]);
// }

// function assertCommitAllLeavesNoChangeInTheRepo(): void {
//     // Make a repo with one file, then commit.
//     const repo = createRepo({ "a.ts": "x\n" });
//     addAllFilesInCommit(repo);
//     // Git sees no change.
//     assert.deepEqual(readGitOutput(repo, ["status", "--porcelain"]), []);
// }

// function assertCommitAllCommitsAFileInAFolder(): void {
//     // Make a repo with a file in a folder, then commit.
//     const repo = createRepo({ "sub/a.ts": "x\n" });
//     addAllFilesInCommit(repo);
//     // The commit holds the file.
//     assert.deepEqual(readGitOutput(repo, ["ls-tree", "-r", "--name-only", "HEAD"]), ["sub/a.ts"]);
// }

// function assertCommitAllThrowsForARepoWithNoFiles(): void {
//     // Make a repo with no files.
//     const repo = createRepo({});
//     // There is nothing to commit, so the commit throws.
//     assert.throws(addAllFilesInCommit.bind(null, repo));
// }

// test("test_read_repo_file_reads_the_text_of_a_file", assertReadRepoFileReadsTheTextOfAFile);

// test("test_read_repo_file_reads_an_empty_file", assertReadRepoFileReadsAnEmptyFile);

// test("test_read_repo_file_throws_for_a_file_that_does_not_exist", assertReadRepoFileThrowsForAFileThatDoesNotExist);

// test("test_read_git_output_gives_the_lines_of_the_output", assertReadGitOutputGivesTheLinesOfTheOutput);

// test("test_read_git_output_gives_no_lines_for_no_output", assertReadGitOutputGivesNoLinesForNoOutput);

// test("test_read_git_output_sorts_the_lines", assertReadGitOutputSortsTheLines);

// test("test_read_git_output_throws_for_a_git_command_that_fails", assertReadGitOutputThrowsForAGitCommandThatFails);

// test("test_commit_all_makes_one_commit_with_the_message_files", assertCommitAllMakesOneCommitWithTheMessageFiles);

// test("test_commit_all_leaves_no_change_in_the_repo", assertCommitAllLeavesNoChangeInTheRepo);

// test("test_commit_all_commits_a_file_in_a_folder", assertCommitAllCommitsAFileInAFolder);

// test("test_commit_all_throws_for_a_repo_with_no_files", assertCommitAllThrowsForARepoWithNoFiles);
