import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { createCommit, createRepo, createRepoWithSubmodule, executeGit } from "./proofTestHelpers.ts";

// function test_createCommitReturnsASevenCharacterLowercaseHash(): void {
//     // make a repository and a commit in it
//     const repo = createRepo();
//     const hash = createCommit(repo, "work");
//     // the hash has seven hex characters
//     assert.match(hash, /^[0-9a-f]{7}$/);
// }

// function test_createCommitReturnsTheHashOfTheHeadCommit(): void {
//     // make a repository and a commit in it
//     const repo = createRepo();
//     const hash = createCommit(repo, "work");
//     // the hash is the start of the head commit
//     assert.equal(executeGit(repo, ["rev-parse", "HEAD"]).startsWith(hash), true);
// }

// function test_createCommitStoresTheMessageAsTheSubject(): void {
//     // make a repository and a commit in it
//     const repo = createRepo();
//     createCommit(repo, "my message");
//     // the subject of the head commit is the message
//     assert.equal(executeGit(repo, ["log", "-1", "--format=%s"]), "my message");
// }

// function test_createCommitAddsOneCommitToTheHistory(): void {
//     // make a repository and count its commits
//     const repo = createRepo();
//     const countBefore = Number(executeGit(repo, ["rev-list", "--count", "HEAD"]));
//     // make a commit
//     createCommit(repo, "work");
//     // the count is one higher
//     assert.equal(Number(executeGit(repo, ["rev-list", "--count", "HEAD"])), countBefore + 1);
// }

// function test_createCommitGivesADifferentHashForASecondCommit(): void {
//     // make a repository and two commits in it
//     const repo = createRepo();
//     const first = createCommit(repo, "work");
//     const second = createCommit(repo, "work");
//     // the two hashes differ, even for the same message
//     assert.notEqual(first, second);
// }

// function test_createCommitThrowsForAnEmptyMessage(): void {
//     // make a repository
//     const repo = createRepo();
//     // git refuses an empty message, so the function throws
//     assert.throws(createCommit.bind(null, repo, ""));
// }

// function test_createRepoMakesAGitRepository(): void {
//     // call the function
//     const repo = createRepo();
//     // the folder has a .git folder
//     assert.equal(existsSync(join(repo, ".git")), true);
// }

// function test_createRepoMakesExactlyOneCommitWithTheSubjectFirst(): void {
//     // call the function
//     const repo = createRepo();
//     // the history holds one commit and its subject is first
//     assert.equal(executeGit(repo, ["rev-list", "--count", "HEAD"]), "1");
//     assert.equal(executeGit(repo, ["log", "-1", "--format=%s"]), "first");
// }

// function test_createRepoMakesACleanWorkingTree(): void {
//     // call the function
//     const repo = createRepo();
//     // git status shows no change
//     assert.equal(executeGit(repo, ["status", "--porcelain"]), "");
// }

// function test_createRepoWithSubmoduleHoldsTheLibFolderAndTheGitmodulesFile(): void {
//     // call the function
//     const repo = createRepoWithSubmodule();
//     // the repository has the lib folder and the .gitmodules file
//     assert.equal(statSync(join(repo, "lib")).isDirectory(), true);
//     assert.equal(existsSync(join(repo, ".gitmodules")), true);
// }

// function test_createRepoWithSubmoduleMakesASecondCommitWithTheSubjectAddLib(): void {
//     // call the function
//     const repo = createRepoWithSubmodule();
//     // the history holds two commits and the head subject is add lib
//     assert.equal(executeGit(repo, ["rev-list", "--count", "HEAD"]), "2");
//     assert.equal(executeGit(repo, ["log", "-1", "--format=%s"]), "add lib");
// }

// function test_createRepoWithSubmoduleMakesACleanWorkingTree(): void {
//     // call the function
//     const repo = createRepoWithSubmodule();
//     // git status shows no change
//     assert.equal(executeGit(repo, ["status", "--porcelain"]), "");
// }

// function test_createRepoWithSubmoduleChecksOutACommitInTheLibFolder(): void {
//     // call the function
//     const repo = createRepoWithSubmodule();
//     // the lib folder has a commit of its own
//     assert.equal(executeGit(join(repo, "lib"), ["rev-list", "--count", "HEAD"]), "1");
// }

// test("createCommit returns a seven character lowercase hash", test_createCommitReturnsASevenCharacterLowercaseHash);
// test("createCommit returns the hash of the head commit", test_createCommitReturnsTheHashOfTheHeadCommit);
// test("createCommit stores the message as the subject", test_createCommitStoresTheMessageAsTheSubject);
// test("createCommit adds one commit to the history", test_createCommitAddsOneCommitToTheHistory);
// test("createCommit gives a different hash for a second commit", test_createCommitGivesADifferentHashForASecondCommit);
// test("createCommit throws for an empty message", test_createCommitThrowsForAnEmptyMessage);
// test("createRepo makes a git repository", test_createRepoMakesAGitRepository);
// test("createRepo makes exactly one commit with the subject first", test_createRepoMakesExactlyOneCommitWithTheSubjectFirst);
// test("createRepo makes a clean working tree", test_createRepoMakesACleanWorkingTree);
// test("createRepoWithSubmodule holds the lib folder and the .gitmodules file", test_createRepoWithSubmoduleHoldsTheLibFolderAndTheGitmodulesFile);
// test("createRepoWithSubmodule makes a second commit with the subject add lib", test_createRepoWithSubmoduleMakesASecondCommitWithTheSubjectAddLib);
// test("createRepoWithSubmodule makes a clean working tree", test_createRepoWithSubmoduleMakesACleanWorkingTree);
// test("createRepoWithSubmodule checks out a commit in the lib folder", test_createRepoWithSubmoduleChecksOutACommitInTheLibFolder);
