import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { createCommit, createCommitInChat, executeGit, findTopLevelFolder, getOpenTaskNumber, getTaskListId, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

// function assertRunGitReturnsTrimmedOutput() {
//     // Set up a repo whose branch is main.
//     const fixture = setUpFixture("pending");
//     // Ask git for the branch name.
//     const branchName = executeGit(fixture.repo, ["rev-parse", "--abbrev-ref", "HEAD"]);
//     // The output has no trailing line break.
//     assert.equal(branchName, "main");
// }

// function assertRunGitThrowsOnBadCommand() {
//     const fixture = setUpFixture("pending");
//     function executeBadGitCommand() {
//         executeGit(fixture.repo, ["no-such-git-command"]);
//     }
//     // A git command that fails throws.
//     assert.throws(executeBadGitCommand);
// }

// function assertMakeCommitReturnsShortHashOfHead() {
//     const fixture = setUpFixture("pending");
//     // Make a commit.
//     const commitHash = createCommit(fixture.repo, "second.txt");
//     // The returned hash is the short hash of HEAD.
//     assert.equal(commitHash, executeGit(fixture.repo, ["rev-parse", "--short", "HEAD"]));
// }

// function assertMakeCommitWritesFileWithItsOwnName() {
//     const fixture = setUpFixture("pending");
//     createCommit(fixture.repo, "second.txt");
//     // The file holds its own name.
//     assert.equal(readFileSync(`${fixture.repo}/second.txt`, "utf8"), "second.txt");
// }

// function assertMakeCommitUsesGivenMessage() {
//     const fixture = setUpFixture("pending");
//     createCommit(fixture.repo, "second.txt", "my message");
//     // The commit title is the given message.
//     assert.equal(executeGit(fixture.repo, ["log", "-1", "--format=%s"]), "my message");
// }

// function assertMakeCommitDefaultMessageNamesTheFile() {
//     const fixture = setUpFixture("pending");
//     createCommit(fixture.repo, "second.txt");
//     // Without a message, the title names the file.
//     assert.equal(executeGit(fixture.repo, ["log", "-1", "--format=%s"]), "title of second.txt");
// }

// function assertSetUpFixtureCreatesRepoWithOneCommit() {
//     const fixture = setUpFixture("pending");
//     // The repo holds exactly the first commit.
//     assert.equal(executeGit(fixture.repo, ["rev-list", "--count", "HEAD"]), "1");
// }

// function assertSetUpFixtureWritesTaskWithGivenStatus() {
//     const fixture = setUpFixture("in_progress");
//     // The task file of the open task holds the given status.
//     const taskText = readFileSync(`${fixture.home}/.claude/tasks/${getTaskListId()}/${getOpenTaskNumber()}.json`, "utf8");
//     assert.equal(JSON.parse(taskText).status, "in_progress");
// }

// function assertSetUpFixtureDoesNotCreateTranscript() {
//     const fixture = setUpFixture("pending");
//     // The transcript path is only a name until writeTranscript runs.
//     assert.equal(existsSync(fixture.transcriptPath), false);
// }

// function assertSetUpFixtureGivesEachCallItsOwnFolder() {
//     const firstFixture = setUpFixture("pending");
//     const secondFixture = setUpFixture("pending");
//     // Two fixtures never share a repo.
//     assert.notEqual(firstFixture.repo, secondFixture.repo);
// }

// function assertWriteTranscriptCreatesEmptyFile() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     // The transcript file exists and is empty.
//     assert.equal(readFileSync(fixture.transcriptPath, "utf8"), "");
// }

// function assertMakeCommitInChatPassesTheMessage() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     createCommitInChat(fixture, fixture.repo, "second.txt", "chosen message");
//     // The commit title is the given message.
//     assert.equal(executeGit(fixture.repo, ["log", "-1", "--format=%s"]), "chosen message");
// }

// function assertFindTopLevelFolderReturnsRepoFolder() {
//     const fixture = setUpFixture("pending");
//     // The top-level folder of the repo is the repo.
//     assert.equal(findTopLevelFolder(fixture.repo), realpathSync(fixture.repo));
// }

// function assertFindTopLevelFolderFromSubfolderReturnsRepoFolder() {
//     const fixture = setUpFixture("pending");
//     const subfolder = `${fixture.repo}/inner-folder`;
//     mkdirSync(subfolder);
//     // Starting from a subfolder still gives the repo folder.
//     assert.equal(findTopLevelFolder(subfolder), realpathSync(fixture.repo));
// }

// test("test_runGit_returns_trimmed_output", assertRunGitReturnsTrimmedOutput);
// test("test_runGit_throws_on_bad_command", assertRunGitThrowsOnBadCommand);
// test("test_makeCommit_returns_short_hash_of_head", assertMakeCommitReturnsShortHashOfHead);
// test("test_makeCommit_writes_file_with_its_own_name", assertMakeCommitWritesFileWithItsOwnName);
// test("test_makeCommit_uses_given_message", assertMakeCommitUsesGivenMessage);
// test("test_makeCommit_default_message_names_the_file", assertMakeCommitDefaultMessageNamesTheFile);
// test("test_setUpFixture_creates_repo_with_one_commit", assertSetUpFixtureCreatesRepoWithOneCommit);
// test("test_setUpFixture_writes_task_with_given_status", assertSetUpFixtureWritesTaskWithGivenStatus);
// test("test_setUpFixture_does_not_create_transcript", assertSetUpFixtureDoesNotCreateTranscript);
// test("test_setUpFixture_gives_each_call_its_own_folder", assertSetUpFixtureGivesEachCallItsOwnFolder);
// test("test_writeTranscript_creates_empty_file", assertWriteTranscriptCreatesEmptyFile);
// test("test_makeCommitInChat_passes_the_message", assertMakeCommitInChatPassesTheMessage);
// test("test_findTopLevelFolder_returns_repo_folder", assertFindTopLevelFolderReturnsRepoFolder);
// test("test_findTopLevelFolder_from_subfolder_returns_repo_folder", assertFindTopLevelFolderFromSubfolderReturnsRepoFolder);
