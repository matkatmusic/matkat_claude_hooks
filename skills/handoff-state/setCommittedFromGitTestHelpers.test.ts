import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRepo, executeGit, writeAndCommitFile } from "./setCommittedFromGitTestHelpers.ts";

// function createEmptyFolder(): string {
//     return mkdtempSync(`${tmpdir()}/handoff-state-helpers-test-`);
// }

// function readGitOutput(folder: string, args: string[]): string {
//     const result = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
//     return result.stdout;
// }

// function assertExecuteGitRunsTheCommandInTheFolder(): void {
//     // an empty folder with no repository
//     const folder = createEmptyFolder();
//     // run git init in it
//     executeGit(folder, ["init", "-q"]);
//     // the folder now holds a .git folder
//     assert.equal(existsSync(`${folder}/.git`), true);
// }

// function assertExecuteGitThrowsWithTheCommandWhenGitFails(): void {
//     // an empty folder
//     const folder = createEmptyFolder();
//     function executeUnknownGitCommand(): void {
//         executeGit(folder, ["not-a-git-command"]);
//     }
//     // a command that git does not know fails with the command text in the error
//     assert.throws(executeUnknownGitCommand, /git not-a-git-command failed/);
// }

// function assertCreateRepoMakesGitFolderInAnExistingFolder(): void {
//     // an existing empty folder
//     const folder = createEmptyFolder();
//     // make it a repository
//     createRepo(folder);
//     // the folder now holds a .git folder
//     assert.equal(existsSync(`${folder}/.git`), true);
// }

// function assertCreateRepoMakesMissingParentFolders(): void {
//     // a folder path whose parent folders do not exist
//     const folder = `${createEmptyFolder()}/one/two`;
//     // make it a repository
//     createRepo(folder);
//     // the nested folder now holds a .git folder
//     assert.equal(existsSync(`${folder}/.git`), true);
// }

// function assertWriteAndCommitFileWritesTheCommittedText(): void {
//     // a new repository
//     const repo = createEmptyFolder();
//     createRepo(repo);
//     // write and commit a.ts
//     writeAndCommitFile(repo, "a.ts");
//     // the file holds the text "committed" and a line break
//     assert.equal(readFileSync(`${repo}/a.ts`, "utf8"), "committed\n");
// }

// function assertWriteAndCommitFileLeavesACleanTree(): void {
//     // a new repository
//     const repo = createEmptyFolder();
//     createRepo(repo);
//     // write and commit a.ts
//     writeAndCommitFile(repo, "a.ts");
//     // git reports no change
//     assert.equal(readGitOutput(repo, ["status", "--porcelain"]), "");
// }

// function assertWriteAndCommitFileNamesTheCommitAfterTheFile(): void {
//     // a new repository
//     const repo = createEmptyFolder();
//     createRepo(repo);
//     // write and commit a.ts
//     writeAndCommitFile(repo, "a.ts");
//     // the newest commit message is "add a.ts"
//     assert.equal(readGitOutput(repo, ["log", "-1", "--format=%s"]), "add a.ts\n");
// }

// function assertWriteAndCommitFileCommitsOneFileInASubfolder(): void {
//     // a new repository with a subfolder
//     const repo = createEmptyFolder();
//     createRepo(repo);
//     mkdirSync(`${repo}/sub`);
//     // write and commit a file inside the subfolder
//     writeAndCommitFile(repo, "sub/d.ts");
//     // git lists the file with its subfolder
//     assert.equal(readGitOutput(repo, ["ls-files"]), "sub/d.ts\n");
// }

// function main(): void {
//     test("test_executeGit_runs_the_command_in_the_folder", assertExecuteGitRunsTheCommandInTheFolder);
//     test("test_executeGit_throws_with_the_command_when_git_fails", assertExecuteGitThrowsWithTheCommandWhenGitFails);
//     test("test_createRepo_makes_a_git_folder_in_an_existing_folder", assertCreateRepoMakesGitFolderInAnExistingFolder);
//     test("test_createRepo_makes_missing_parent_folders", assertCreateRepoMakesMissingParentFolders);
//     test("test_writeAndCommitFile_writes_the_committed_text", assertWriteAndCommitFileWritesTheCommittedText);
//     test("test_writeAndCommitFile_leaves_a_clean_tree", assertWriteAndCommitFileLeavesACleanTree);
//     test("test_writeAndCommitFile_names_the_commit_after_the_file", assertWriteAndCommitFileNamesTheCommitAfterTheFile);
//     test("test_writeAndCommitFile_commits_one_file_in_a_subfolder_repository", assertWriteAndCommitFileCommitsOneFileInASubfolder);
// }

// if (import.meta.main) {
//     main();
// }
