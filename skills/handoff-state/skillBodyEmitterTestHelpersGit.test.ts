// The git helpers of the /handoff-state skill body tests do what their names say.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createFolder, createRepo, executeGit } from "./skillBodyEmitterTestHelpers.ts";

// function readGitOutput(folder: string, args: string[]): string {
//     const result = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
//     assert.equal(result.status, 0, result.stderr);
//     return result.stdout.trim();
// }

// function test_executeGit_runs_a_command_in_the_folder(): void {
//     // Make an empty folder.
//     const folder = createFolder();
//     // Run git init in the folder.
//     executeGit(folder, ["init", "-q"]);
//     // The folder now holds a .git folder.
//     assert.ok(existsSync(join(folder, ".git")));
// }

// function test_executeGit_throws_when_git_fails(): void {
//     // Make an empty folder that is not a git repo.
//     const folder = createFolder();
//     // Run a git command that needs a repo.  The helper throws.
//     assert.throws(executeGit.bind(undefined, folder, ["rev-parse", "HEAD"]), /failed/);
// }

// function test_executeGit_error_names_the_arguments(): void {
//     // Make an empty folder that is not a git repo.
//     const folder = createFolder();
//     // Run a git command that needs a repo.  The error text holds the arguments.
//     assert.throws(executeGit.bind(undefined, folder, ["rev-parse", "HEAD"]), /rev-parse HEAD/);
// }

// function test_executeGit_throws_for_a_folder_that_does_not_exist(): void {
//     // Take a path that does not exist.
//     const missingFolder = join(createFolder(), "missing");
//     // Run git in that path.  The helper throws.
//     assert.throws(executeGit.bind(undefined, missingFolder, ["status"]));
// }

// function test_executeGit_sets_the_commit_author(): void {
//     // Make a repo with a commit made through the helper.
//     const repo = createRepo();
//     // Read the author of the commit.
//     const authorName = readGitOutput(repo, ["log", "-1", "--format=%an"]);
//     // The author is the test author.
//     assert.equal(authorName, "test");
// }

// function test_createRepo_makes_a_git_repo(): void {
//     // Call the helper.
//     const repo = createRepo();
//     // The folder holds a .git folder.
//     assert.ok(existsSync(join(repo, ".git")));
// }

// function test_createRepo_makes_exactly_one_commit(): void {
//     // Call the helper.
//     const repo = createRepo();
//     // Count the commits.
//     const commitCount = readGitOutput(repo, ["rev-list", "--count", "HEAD"]);
//     // There is one commit.
//     assert.equal(commitCount, "1");
// }

// function test_createRepo_commit_is_empty(): void {
//     // Call the helper.
//     const repo = createRepo();
//     // List the files of the commit.
//     const changedFiles = readGitOutput(repo, ["show", "--name-only", "--format=", "HEAD"]);
//     // The commit holds no file.
//     assert.equal(changedFiles, "");
// }

// function test_createRepo_makes_a_new_repo_on_each_call(): void {
//     // Call the helper two times.
//     const firstRepo = createRepo();
//     const secondRepo = createRepo();
//     // The two paths differ.
//     assert.notEqual(firstRepo, secondRepo);
// }

// test("test_executeGit_runs_a_command_in_the_folder", test_executeGit_runs_a_command_in_the_folder);
// test("test_executeGit_throws_when_git_fails", test_executeGit_throws_when_git_fails);
// test("test_executeGit_error_names_the_arguments", test_executeGit_error_names_the_arguments);
// test("test_executeGit_throws_for_a_folder_that_does_not_exist", test_executeGit_throws_for_a_folder_that_does_not_exist);
// test("test_executeGit_sets_the_commit_author", test_executeGit_sets_the_commit_author);
// test("test_createRepo_makes_a_git_repo", test_createRepo_makes_a_git_repo);
// test("test_createRepo_makes_exactly_one_commit", test_createRepo_makes_exactly_one_commit);
// test("test_createRepo_commit_is_empty", test_createRepo_commit_is_empty);
// test("test_createRepo_makes_a_new_repo_on_each_call", test_createRepo_makes_a_new_repo_on_each_call);
