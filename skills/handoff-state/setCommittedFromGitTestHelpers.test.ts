import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createProject, createRepo, executeGit, getSessionId, readState, writeAndCommitFile, writeStateFile, writeTranscript } from "./setCommittedFromGitTestHelpers.ts";

function createEmptyFolder(): string {
    return mkdtempSync(`${tmpdir()}/handoff-state-helpers-test-`);
}

function readGitOutput(folder: string, args: string[]): string {
    const result = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
    return result.stdout;
}

function readTranscriptText(): string {
    return readFileSync(`${process.env.HOME}/.claude/projects/some-project/${getSessionId()}.jsonl`, "utf8");
}

function assertExecuteGitRunsTheCommandInTheFolder(): void {
    // an empty folder with no repository
    const folder = createEmptyFolder();
    // run git init in it
    executeGit(folder, ["init", "-q"]);
    // the folder now holds a .git folder
    assert.equal(existsSync(`${folder}/.git`), true);
}

function assertExecuteGitThrowsWithTheCommandWhenGitFails(): void {
    // an empty folder
    const folder = createEmptyFolder();
    function executeUnknownGitCommand(): void {
        executeGit(folder, ["not-a-git-command"]);
    }
    // a command that git does not know fails with the command text in the error
    assert.throws(executeUnknownGitCommand, /git not-a-git-command failed/);
}

function assertCreateRepoMakesGitFolderInAnExistingFolder(): void {
    // an existing empty folder
    const folder = createEmptyFolder();
    // make it a repository
    createRepo(folder);
    // the folder now holds a .git folder
    assert.equal(existsSync(`${folder}/.git`), true);
}

function assertCreateRepoMakesMissingParentFolders(): void {
    // a folder path whose parent folders do not exist
    const folder = `${createEmptyFolder()}/one/two`;
    // make it a repository
    createRepo(folder);
    // the nested folder now holds a .git folder
    assert.equal(existsSync(`${folder}/.git`), true);
}

function assertWriteAndCommitFileWritesTheCommittedText(): void {
    // a new repository
    const repo = createEmptyFolder();
    createRepo(repo);
    // write and commit a.ts
    writeAndCommitFile(repo, "a.ts");
    // the file holds the text "committed" and a line break
    assert.equal(readFileSync(`${repo}/a.ts`, "utf8"), "committed\n");
}

function assertWriteAndCommitFileLeavesACleanTree(): void {
    // a new repository
    const repo = createEmptyFolder();
    createRepo(repo);
    // write and commit a.ts
    writeAndCommitFile(repo, "a.ts");
    // git reports no change
    assert.equal(readGitOutput(repo, ["status", "--porcelain"]), "");
}

function assertWriteAndCommitFileNamesTheCommitAfterTheFile(): void {
    // a new repository
    const repo = createEmptyFolder();
    createRepo(repo);
    // write and commit a.ts
    writeAndCommitFile(repo, "a.ts");
    // the newest commit message is "add a.ts"
    assert.equal(readGitOutput(repo, ["log", "-1", "--format=%s"]), "add a.ts\n");
}

function assertWriteAndCommitFileCommitsOneFileInASubfolder(): void {
    // a new repository with a subfolder
    const repo = createEmptyFolder();
    createRepo(repo);
    mkdirSync(`${repo}/sub`);
    // write and commit a file inside the subfolder
    writeAndCommitFile(repo, "sub/d.ts");
    // git lists the file with its subfolder
    assert.equal(readGitOutput(repo, ["ls-files"]), "sub/d.ts\n");
}

function assertWriteTranscriptWritesOneJsonLinePerObject(): void {
    // write two objects as a transcript
    writeTranscript([{ a: 1 }, { b: 2 }]);
    // the transcript file holds one JSON line for each object
    assert.equal(readTranscriptText(), `{"a":1}\n{"b":2}\n`);
}

function assertWriteTranscriptWritesOnlyALineBreakForNoObjects(): void {
    // write an empty list as a transcript
    writeTranscript([]);
    // the transcript file holds only a line break
    assert.equal(readTranscriptText(), "\n");
}

function assertWriteTranscriptSetsHomeToANewFolder(): void {
    // remember the home folder before the call
    const homeBefore = process.env.HOME;
    // write a transcript
    writeTranscript([]);
    // the home folder is now a different folder
    assert.notEqual(process.env.HOME, homeBefore);
}

function assertCreateProjectCommitsTheFileATs(): void {
    // make a project
    const root = createProject();
    // git lists only a.ts as a file of the repository
    assert.equal(readGitOutput(root, ["ls-files"]), "a.ts\n");
}

function assertCreateProjectLeavesACleanTree(): void {
    // make a project
    const root = createProject();
    // git reports no change
    assert.equal(readGitOutput(root, ["status", "--porcelain"]), "");
}

function assertCreateProjectMakesTheIdleStateFolder(): void {
    // make a project
    const root = createProject();
    // the .idleState folder exists
    assert.equal(existsSync(`${root}/.idleState`), true);
}

function assertCreateProjectWritesAnEmptyTranscript(): void {
    // make a project
    createProject();
    // the transcript of the session holds only a line break
    assert.equal(readTranscriptText(), "\n");
}

function assertWriteStateFileReturnsAPathInTheIdleStateFolder(): void {
    // make a project
    const root = createProject();
    // write a state file
    const path = writeStateFile(root, ["a.ts"]);
    // the path names the stamped file inside .idleState
    assert.equal(path, `${root}/.idleState/2026-11-05-1000-abcdef12.json`);
}

function assertWriteStateFileWritesOneNotCommittedDoneItemWithTheFiles(): void {
    // make a project
    const root = createProject();
    // write a state file for two files
    const path = writeStateFile(root, ["a.ts", "b.ts"]);
    // the file holds one done item with those files and isCommitted false
    const written = JSON.parse(readFileSync(path, "utf8"));
    assert.deepEqual(written.done, [{ item: "the work", files: ["a.ts", "b.ts"], isCommitted: false }]);
}

function assertWriteStateFileWritesVersionTwoAndTheSessionId(): void {
    // make a project
    const root = createProject();
    // write a state file
    const path = writeStateFile(root, []);
    // the file holds version 2 and the session id
    const written = JSON.parse(readFileSync(path, "utf8"));
    assert.deepEqual([written.version, written.sessionId], [2, getSessionId()]);
}

function assertWriteStateFileWritesAnEmptyFileListForNoFiles(): void {
    // make a project
    const root = createProject();
    // write a state file for no files
    const path = writeStateFile(root, []);
    // the done item holds an empty file list
    const written = JSON.parse(readFileSync(path, "utf8"));
    assert.deepEqual(written.done[0].files, []);
}

function assertReadStateReturnsTheParsedFile(): void {
    // a JSON file
    const path = `${createEmptyFolder()}/state.json`;
    writeFileSync(path, JSON.stringify({ version: 2, sessionId: "x", done: [] }));
    // read it as a state
    const state = readState(path);
    // the state holds the values of the file
    assert.deepEqual(state, { version: 2, sessionId: "x", done: [] });
}

function assertReadStateThrowsForAMissingFile(): void {
    // a path with no file
    const path = `${createEmptyFolder()}/missing.json`;
    function readMissingState(): void {
        readState(path);
    }
    // reading it throws the error of the missing file
    assert.throws(readMissingState, /ENOENT/);
}

function assertReadStateThrowsForTextThatIsNotJson(): void {
    // a file that holds text that is not JSON
    const path = `${createEmptyFolder()}/state.json`;
    writeFileSync(path, "not json");
    function readBrokenState(): void {
        readState(path);
    }
    // reading it throws a syntax error
    assert.throws(readBrokenState, SyntaxError);
}

function main(): void {
    test("test_executeGit_runs_the_command_in_the_folder", assertExecuteGitRunsTheCommandInTheFolder);
    test("test_executeGit_throws_with_the_command_when_git_fails", assertExecuteGitThrowsWithTheCommandWhenGitFails);
    test("test_createRepo_makes_a_git_folder_in_an_existing_folder", assertCreateRepoMakesGitFolderInAnExistingFolder);
    test("test_createRepo_makes_missing_parent_folders", assertCreateRepoMakesMissingParentFolders);
    test("test_writeAndCommitFile_writes_the_committed_text", assertWriteAndCommitFileWritesTheCommittedText);
    test("test_writeAndCommitFile_leaves_a_clean_tree", assertWriteAndCommitFileLeavesACleanTree);
    test("test_writeAndCommitFile_names_the_commit_after_the_file", assertWriteAndCommitFileNamesTheCommitAfterTheFile);
    test("test_writeAndCommitFile_commits_one_file_in_a_subfolder_repository", assertWriteAndCommitFileCommitsOneFileInASubfolder);
    test("test_writeTranscript_writes_one_json_line_per_object", assertWriteTranscriptWritesOneJsonLinePerObject);
    test("test_writeTranscript_writes_only_a_line_break_for_no_objects", assertWriteTranscriptWritesOnlyALineBreakForNoObjects);
    test("test_writeTranscript_sets_home_to_a_new_folder", assertWriteTranscriptSetsHomeToANewFolder);
    test("test_createProject_commits_the_file_a_ts", assertCreateProjectCommitsTheFileATs);
    test("test_createProject_leaves_a_clean_tree", assertCreateProjectLeavesACleanTree);
    test("test_createProject_makes_the_idle_state_folder", assertCreateProjectMakesTheIdleStateFolder);
    test("test_createProject_writes_an_empty_transcript", assertCreateProjectWritesAnEmptyTranscript);
    test("test_writeStateFile_returns_a_path_in_the_idle_state_folder", assertWriteStateFileReturnsAPathInTheIdleStateFolder);
    test("test_writeStateFile_writes_one_not_committed_done_item_with_the_files", assertWriteStateFileWritesOneNotCommittedDoneItemWithTheFiles);
    test("test_writeStateFile_writes_version_two_and_the_session_id", assertWriteStateFileWritesVersionTwoAndTheSessionId);
    test("test_writeStateFile_writes_an_empty_file_list_for_no_files", assertWriteStateFileWritesAnEmptyFileListForNoFiles);
    test("test_readState_returns_the_parsed_file", assertReadStateReturnsTheParsedFile);
    test("test_readState_throws_for_a_missing_file", assertReadStateThrowsForAMissingFile);
    test("test_readState_throws_for_text_that_is_not_json", assertReadStateThrowsForTextThatIsNotJson);
}

if (import.meta.main) {
    main();
}
