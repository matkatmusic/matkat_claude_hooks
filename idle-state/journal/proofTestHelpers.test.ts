import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync, realpathSync, statSync } from "node:fs";
import { createFolder, createRepo, executeGit } from "./proofTestHelpers.ts";

// function test_createFolderMakesAnExistingFolder(): void {
//     // call the function
//     const folder = createFolder();
//     // the path exists and is a folder
//     assert.equal(statSync(folder).isDirectory(), true);
// }

// function test_createFolderMakesAnEmptyFolder(): void {
//     // call the function
//     const folder = createFolder();
//     // the folder holds no file
//     assert.deepEqual(readdirSync(folder), []);
// }

// function test_createFolderReturnsAPathWithNoSymbolicLink(): void {
//     // call the function
//     const folder = createFolder();
//     // the real path is the same as the returned path
//     assert.equal(realpathSync(folder), folder);
// }

// function test_createFolderReturnsANewFolderEachCall(): void {
//     // call the function two times
//     const first = createFolder();
//     const second = createFolder();
//     // the two paths differ
//     assert.notEqual(first, second);
// }

// function test_executeGitReturnsTheOutputOfTheCommand(): void {
//     // make a repository
//     const repo = createRepo();
//     // run a command that prints one word
//     const output = executeGit(repo, ["rev-parse", "--is-inside-work-tree"]);
//     // the output is that word
//     assert.equal(output, "true");
// }

// function test_executeGitTrimsTheNewlineAtTheEndOfTheOutput(): void {
//     // make a repository
//     const repo = createRepo();
//     // run a command whose output ends with a newline
//     const output = executeGit(repo, ["rev-parse", "--show-toplevel"]);
//     // the returned text has no newline at the end
//     assert.equal(output.endsWith("\n"), false);
// }

// function test_executeGitSendsTheInputTextToTheCommand(): void {
//     // make a repository
//     const repo = createRepo();
//     // hash the text hello and a newline, which git reads from the input
//     const hash = executeGit(repo, ["hash-object", "--stdin"], "hello\n");
//     // the hash is the known git hash of that text
//     assert.equal(hash, "ce013625030ba8dba906f756967f9e9ca394464a");
// }

// function test_executeGitThrowsWhenTheCommandFails(): void {
//     // make a repository
//     const repo = createRepo();
//     // a git command that does not exist throws
//     assert.throws(executeGit.bind(null, repo, ["no-such-command"]));
// }

// function test_executeGitThrowsInAFolderThatIsNotARepository(): void {
//     // make an empty folder
//     const folder = createFolder();
//     // asking for the head commit there throws
//     assert.throws(executeGit.bind(null, folder, ["rev-parse", "HEAD"]));
// }

// test("createFolder makes an existing folder", test_createFolderMakesAnExistingFolder);
// test("createFolder makes an empty folder", test_createFolderMakesAnEmptyFolder);
// test("createFolder returns a path with no symbolic link", test_createFolderReturnsAPathWithNoSymbolicLink);
// test("createFolder returns a new folder each call", test_createFolderReturnsANewFolderEachCall);
// test("executeGit returns the output of the command", test_executeGitReturnsTheOutputOfTheCommand);
// test("executeGit trims the newline at the end of the output", test_executeGitTrimsTheNewlineAtTheEndOfTheOutput);
// test("executeGit sends the input text to the command", test_executeGitSendsTheInputTextToTheCommand);
// test("executeGit throws when the command fails", test_executeGitThrowsWhenTheCommandFails);
// test("executeGit throws in a folder that is not a repository", test_executeGitThrowsInAFolderThatIsNotARepository);
