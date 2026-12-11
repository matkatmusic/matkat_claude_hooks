import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { createRepo, createSubmodule, createWorktree } from "./journalTestHelpers.ts";

// function getGitOutput(folder: string, args: string[]): string {
//     const result = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
//     if (result.status !== 0)
//         throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
//     return result.stdout.trim();
// }

// function test_createRepoMakesAGitRepository(): void {
//     // call the function
//     const repo = createRepo();
//     // the folder has a .git folder
//     assert.equal(existsSync(join(repo, ".git")), true);
// }

// function test_createRepoMakesExactlyOneCommit(): void {
//     // call the function
//     const repo = createRepo();
//     // the history holds one commit
//     assert.equal(getGitOutput(repo, ["rev-list", "--count", "HEAD"]), "1");
// }

// function test_createRepoMakesACleanWorkingTree(): void {
//     // call the function
//     const repo = createRepo();
//     // git status shows no change
//     assert.equal(getGitOutput(repo, ["status", "--porcelain"]), "");
// }

// function test_createWorktreeReturnsAFolderNamedTree(): void {
//     // make a repository and a worktree of it
//     const repo = createRepo();
//     const worktree = createWorktree(repo);
//     // the worktree folder is named tree and exists
//     assert.equal(basename(worktree), "tree");
//     assert.equal(statSync(worktree).isDirectory(), true);
// }

// function test_createWorktreeIsOutsideTheRepository(): void {
//     // make a repository and a worktree of it
//     const repo = createRepo();
//     const worktree = createWorktree(repo);
//     // the worktree path does not start with the repository path
//     assert.equal(worktree.startsWith(repo), false);
// }

// function test_createWorktreeChecksOutTheSideBranch(): void {
//     // make a repository and a worktree of it
//     const repo = createRepo();
//     const worktree = createWorktree(repo);
//     // the worktree is on the branch side
//     assert.equal(getGitOutput(worktree, ["branch", "--show-current"]), "side");
// }

// function test_createWorktreeMakesAGitFileNotAGitFolder(): void {
//     // make a repository and a worktree of it
//     const repo = createRepo();
//     const worktree = createWorktree(repo);
//     // the .git entry of a worktree is a file
//     assert.equal(statSync(join(worktree, ".git")).isFile(), true);
// }

// function test_createSubmoduleReturnsTheLibFolderOfTheParent(): void {
//     // make a parent repository and add a submodule to it
//     const parent = createRepo();
//     const submodule = createSubmodule(parent);
//     // the path is the lib folder in the parent and it exists
//     assert.equal(submodule, join(parent, "lib"));
//     assert.equal(statSync(submodule).isDirectory(), true);
// }

// function test_createSubmoduleWritesTheGitmodulesFileInTheParent(): void {
//     // make a parent repository and add a submodule to it
//     const parent = createRepo();
//     createSubmodule(parent);
//     // the parent has a .gitmodules file
//     assert.equal(existsSync(join(parent, ".gitmodules")), true);
// }

// function test_createSubmoduleChecksOutTheCommitOfTheSource(): void {
//     // make a parent repository and add a submodule to it
//     const parent = createRepo();
//     const submodule = createSubmodule(parent);
//     // the submodule has a commit of its own
//     assert.equal(getGitOutput(submodule, ["rev-list", "--count", "HEAD"]), "1");
// }

// test("createRepo makes a git repository", test_createRepoMakesAGitRepository);
// test("createRepo makes exactly one commit", test_createRepoMakesExactlyOneCommit);
// test("createRepo makes a clean working tree", test_createRepoMakesACleanWorkingTree);
// test("createWorktree returns a folder named tree", test_createWorktreeReturnsAFolderNamedTree);
// test("createWorktree is outside the repository", test_createWorktreeIsOutsideTheRepository);
// test("createWorktree checks out the side branch", test_createWorktreeChecksOutTheSideBranch);
// test("createWorktree makes a .git file not a .git folder", test_createWorktreeMakesAGitFileNotAGitFolder);
// test("createSubmodule returns the lib folder of the parent", test_createSubmoduleReturnsTheLibFolderOfTheParent);
// test("createSubmodule writes the .gitmodules file in the parent", test_createSubmoduleWritesTheGitmodulesFileInTheParent);
// test("createSubmodule checks out the commit of the source", test_createSubmoduleChecksOutTheCommitOfTheSource);
