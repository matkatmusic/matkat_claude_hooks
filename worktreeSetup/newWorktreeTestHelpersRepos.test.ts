#!/usr/bin/env bun
import { after, describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRepoWithOneCommittedFile, executeGit } from "./newWorktreeTestHelpers.ts";

// class MadeRepoFolders {
//     private static instance: MadeRepoFolders | undefined;
//     public readonly folders: string[] = [];
//
//     private constructor() {}
//
//     public static getInstance(): MadeRepoFolders {
//         if (!MadeRepoFolders.instance)
//             MadeRepoFolders.instance = new MadeRepoFolders();
//         return MadeRepoFolders.instance;
//     }
// }

// function createTrackedRepo(): string {
//     const repoDir = createRepoWithOneCommittedFile();
//     MadeRepoFolders.getInstance().folders.push(repoDir);
//     return repoDir;
// }

// function removeMadeRepoFolders(): void {
//     for (const folder of MadeRepoFolders.getInstance().folders) {
//         rmSync(folder, { recursive: true, force: true });
//     }
// }

// function assert_executeGit_runs_command_in_given_folder(): void {
//     // Make a repo with one commit.
//     const repoDir = createTrackedRepo();
//     // Create a branch with the function.
//     executeGit(repoDir, ["branch", "side-branch"]);
//     // Ask git directly for the branch list.
//     const branchList = spawnSync("git", ["-C", repoDir, "branch", "--list", "side-branch"], { encoding: "utf8" });
//     // The new branch must be in the list.
//     assert.match(branchList.stdout, /side-branch/);
// }

// function assert_executeGit_throws_when_git_exits_non_zero(): void {
//     // Make a repo with one commit.
//     const repoDir = createTrackedRepo();
//     // Run a git command that must fail: check out a branch that does not exist.  The function must throw.
//     function executeCheckoutOfMissingBranch(): void {
//         executeGit(repoDir, ["checkout", "branch-that-does-not-exist"]);
//     }
//     assert.throws(executeCheckoutOfMissingBranch);
// }

// function assert_executeGit_throws_when_folder_is_not_a_repo(): void {
//     // Use a folder that does not exist, then run a git command in it. The function must throw.
//     function executeStatusInMissingFolder(): void {
//         executeGit("/nonexistent-folder-for-test", ["status"]);
//     }
//     assert.throws(executeStatusInMissingFolder);
// }

// function assert_executeGit_sets_commit_author_without_global_config(): void {
//     // Make a repo with one commit.
//     const repoDir = createTrackedRepo();
//     // Read the author name of the commit.
//     const authorName = spawnSync("git", ["-C", repoDir, "log", "-1", "--format=%an"], { encoding: "utf8" });
//     // The author must be the fixed test name from the helper flags.
//     assert.equal(authorName.stdout.trim(), "test");
// }

// function assert_createRepoWithOneCommittedFile_returns_existing_folder(): void {
//     // Call the function.
//     const repoDir = createTrackedRepo();
//     // The returned folder must contain a .git entry.
//     assert.ok(existsSync(`${repoDir}/.git`));
// }

// function assert_createRepoWithOneCommittedFile_writes_file_with_hello_text(): void {
//     // Call the function.
//     const repoDir = createTrackedRepo();
//     // Read file.txt from the repo.
//     const fileText = readFileSync(`${repoDir}/file.txt`, "utf8");
//     // The text must be hello and one line break.
//     assert.equal(fileText, "hello\n");
// }

// function assert_createRepoWithOneCommittedFile_makes_exactly_one_commit_on_main(): void {
//     // Call the function.
//     const repoDir = createTrackedRepo();
//     // Count the commits on the main branch.
//     const commitCount = spawnSync("git", ["-C", repoDir, "rev-list", "--count", "main"], { encoding: "utf8" });
//     // There must be exactly one commit.
//     assert.equal(commitCount.stdout.trim(), "1");
// }

// function assert_createRepoWithOneCommittedFile_leaves_clean_working_tree(): void {
//     // Call the function.
//     const repoDir = createTrackedRepo();
//     // Ask git for the short status.
//     const status = spawnSync("git", ["-C", repoDir, "status", "--porcelain"], { encoding: "utf8" });
//     // The status must be empty: the file is committed.
//     assert.equal(status.stdout, "");
// }

// function assert_createRepoWithOneCommittedFile_returns_different_folder_each_call(): void {
//     // Call the function two times.
//     const firstRepoDir = createTrackedRepo();
//     const secondRepoDir = createTrackedRepo();
//     // The two folders must differ.
//     assert.notEqual(firstRepoDir, secondRepoDir);
// }

// function registerExecuteGitTests(): void {
//     after(removeMadeRepoFolders);
//     test("test_executeGit_runs_command_in_given_folder", assert_executeGit_runs_command_in_given_folder);
//     test("test_executeGit_throws_when_git_exits_non_zero", assert_executeGit_throws_when_git_exits_non_zero);
//     test("test_executeGit_throws_when_folder_is_not_a_repo", assert_executeGit_throws_when_folder_is_not_a_repo);
//     test("test_executeGit_sets_commit_author_without_global_config", assert_executeGit_sets_commit_author_without_global_config);
// }

// function registerCreateRepoWithOneCommittedFileTests(): void {
//     after(removeMadeRepoFolders);
//     test("test_createRepoWithOneCommittedFile_returns_existing_folder", assert_createRepoWithOneCommittedFile_returns_existing_folder);
//     test("test_createRepoWithOneCommittedFile_writes_file_with_hello_text", assert_createRepoWithOneCommittedFile_writes_file_with_hello_text);
//     test("test_createRepoWithOneCommittedFile_makes_exactly_one_commit_on_main", assert_createRepoWithOneCommittedFile_makes_exactly_one_commit_on_main);
//     test("test_createRepoWithOneCommittedFile_leaves_clean_working_tree", assert_createRepoWithOneCommittedFile_leaves_clean_working_tree);
//     test("test_createRepoWithOneCommittedFile_returns_different_folder_each_call", assert_createRepoWithOneCommittedFile_returns_different_folder_each_call);
// }

// function main(): void {
//     describe("executeGit", registerExecuteGitTests);
//     describe("createRepoWithOneCommittedFile", registerCreateRepoWithOneCommittedFileTests);
// }

// if (import.meta.main) {
//     main();
// }
