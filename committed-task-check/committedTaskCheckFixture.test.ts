import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { assertBlocksWithCommit, findTopLevelFolder, makeCommit, makeCommitInChat, OPEN_TASK_NUMBER, readReason, recordCommitInChat, recordEditInChat, recordToolCall, runGit, runHook, setUpFixture, sleepPastNextSecond, TASK_LIST_ID, writeTranscript } from "./committedTaskCheckFixture.ts";

interface ContentBlock {
    type: string;
    id: string;
    name: string;
    input: { command: string; file_path: string };
    tool_use_id: string;
    content: string;
    is_error: boolean;
}

interface TranscriptLine {
    type: string;
    message: { content: ContentBlock[] };
}

function readTranscriptLines(transcriptPath: string): TranscriptLine[] {
    const text = readFileSync(transcriptPath, "utf8");
    const lines: TranscriptLine[] = [];
    for (const line of text.split("\n")) {
        if (line !== "")
            lines.push(JSON.parse(line));
    }
    return lines;
}

function assertRunGitReturnsTrimmedOutput() {
    // Set up a repo whose branch is main.
    const fixture = setUpFixture("pending");
    // Ask git for the branch name.
    const branchName = runGit(fixture.repo, ["rev-parse", "--abbrev-ref", "HEAD"]);
    // The output has no trailing line break.
    assert.equal(branchName, "main");
}

function assertRunGitThrowsOnBadCommand() {
    const fixture = setUpFixture("pending");
    function runBadGitCommand() {
        runGit(fixture.repo, ["no-such-git-command"]);
    }
    // A git command that fails throws.
    assert.throws(runBadGitCommand);
}

function assertMakeCommitReturnsShortHashOfHead() {
    const fixture = setUpFixture("pending");
    // Make a commit.
    const commitHash = makeCommit(fixture.repo, "second.txt");
    // The returned hash is the short hash of HEAD.
    assert.equal(commitHash, runGit(fixture.repo, ["rev-parse", "--short", "HEAD"]));
}

function assertMakeCommitWritesFileWithItsOwnName() {
    const fixture = setUpFixture("pending");
    makeCommit(fixture.repo, "second.txt");
    // The file holds its own name.
    assert.equal(readFileSync(`${fixture.repo}/second.txt`, "utf8"), "second.txt");
}

function assertMakeCommitUsesGivenMessage() {
    const fixture = setUpFixture("pending");
    makeCommit(fixture.repo, "second.txt", "my message");
    // The commit title is the given message.
    assert.equal(runGit(fixture.repo, ["log", "-1", "--format=%s"]), "my message");
}

function assertMakeCommitDefaultMessageNamesTheFile() {
    const fixture = setUpFixture("pending");
    makeCommit(fixture.repo, "second.txt");
    // Without a message, the title names the file.
    assert.equal(runGit(fixture.repo, ["log", "-1", "--format=%s"]), "title of second.txt");
}

function assertSetUpFixtureCreatesRepoWithOneCommit() {
    const fixture = setUpFixture("pending");
    // The repo holds exactly the first commit.
    assert.equal(runGit(fixture.repo, ["rev-list", "--count", "HEAD"]), "1");
}

function assertSetUpFixtureWritesTaskWithGivenStatus() {
    const fixture = setUpFixture("in_progress");
    // The task file of the open task holds the given status.
    const taskText = readFileSync(`${fixture.home}/.claude/tasks/${TASK_LIST_ID}/${OPEN_TASK_NUMBER}.json`, "utf8");
    assert.equal(JSON.parse(taskText).status, "in_progress");
}

function assertSetUpFixtureDoesNotCreateTranscript() {
    const fixture = setUpFixture("pending");
    // The transcript path is only a name until writeTranscript runs.
    assert.equal(existsSync(fixture.transcriptPath), false);
}

function assertSetUpFixtureGivesEachCallItsOwnFolder() {
    const firstFixture = setUpFixture("pending");
    const secondFixture = setUpFixture("pending");
    // Two fixtures never share a repo.
    assert.notEqual(firstFixture.repo, secondFixture.repo);
}

function assertWriteTranscriptCreatesEmptyFile() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    // The transcript file exists and is empty.
    assert.equal(readFileSync(fixture.transcriptPath, "utf8"), "");
}

function assertRecordToolCallAppendsUseLineAndResultLine() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    // Record one tool call.
    recordToolCall(fixture.transcriptPath, { name: "Bash", input: { command: "ls" }, result: "done" });
    // The transcript holds two lines.
    const lines = readTranscriptLines(fixture.transcriptPath);
    assert.equal(lines.length, 2);
    // The first line is the tool use and the second line is its result.
    assert.equal(lines[0].message.content[0].type, "tool_use");
    assert.equal(lines[0].message.content[0].name, "Bash");
    assert.equal(lines[1].message.content[0].type, "tool_result");
    assert.equal(lines[1].message.content[0].content, "done");
}

function assertRecordToolCallLinksResultToUseById() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "done" });
    const lines = readTranscriptLines(fixture.transcriptPath);
    // The result names the id of the use.
    assert.equal(lines[1].message.content[0].tool_use_id, lines[0].message.content[0].id);
}

function assertRecordToolCallGivesEachCallItsOwnId() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "one" });
    recordToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "two" });
    const lines = readTranscriptLines(fixture.transcriptPath);
    // The two uses have different ids.
    assert.notEqual(lines[0].message.content[0].id, lines[2].message.content[0].id);
}

function assertRecordToolCallDefaultsToNoError() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "done" });
    // Without isError, the result is not an error.
    assert.equal(readTranscriptLines(fixture.transcriptPath)[1].message.content[0].is_error, false);
}

function assertRecordToolCallMarksErrorResult() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordToolCall(fixture.transcriptPath, { name: "Edit", input: {}, result: "refused", isError: true });
    // With isError, the result is an error.
    assert.equal(readTranscriptLines(fixture.transcriptPath)[1].message.content[0].is_error, true);
}

function assertRecordToolCallUsesGivenUseLineType() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "done", useLineType: "api-request-blob" });
    // The use line takes the given type.
    assert.equal(readTranscriptLines(fixture.transcriptPath)[0].type, "api-request-blob");
}

function assertRecordCommitInChatWritesHashInResult() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordCommitInChat(fixture.transcriptPath, "abc1234");
    const lines = readTranscriptLines(fixture.transcriptPath);
    // The use is a git commit command.
    assert.ok(lines[0].message.content[0].input.command.startsWith("git commit"));
    // The result shows the hash.
    assert.ok(lines[1].message.content[0].content.includes("abc1234"));
}

function assertRecordEditInChatWritesEditOfFilePath() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordEditInChat(fixture.transcriptPath, "/some/folder/file.txt");
    const useBlock = readTranscriptLines(fixture.transcriptPath)[0].message.content[0];
    // The use is an Edit of the given file.
    assert.equal(useBlock.name, "Edit");
    assert.equal(useBlock.input.file_path, "/some/folder/file.txt");
}

function assertMakeCommitInChatRecordsTheReturnedHash() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = makeCommitInChat(fixture, fixture.repo, "second.txt");
    // The returned hash is the hash of HEAD.
    assert.equal(commitHash, runGit(fixture.repo, ["rev-parse", "--short", "HEAD"]));
    // The transcript result shows the same hash.
    const lines = readTranscriptLines(fixture.transcriptPath);
    assert.ok(lines[1].message.content[0].content.includes(commitHash));
}

function assertMakeCommitInChatPassesTheMessage() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommitInChat(fixture, fixture.repo, "second.txt", "chosen message");
    // The commit title is the given message.
    assert.equal(runGit(fixture.repo, ["log", "-1", "--format=%s"]), "chosen message");
}

function assertFindTopLevelFolderReturnsRepoFolder() {
    const fixture = setUpFixture("pending");
    // The top-level folder of the repo is the repo.
    assert.equal(findTopLevelFolder(fixture.repo), realpathSync(fixture.repo));
}

function assertFindTopLevelFolderFromSubfolderReturnsRepoFolder() {
    const fixture = setUpFixture("pending");
    const subfolder = `${fixture.repo}/inner-folder`;
    mkdirSync(subfolder);
    // Starting from a subfolder still gives the repo folder.
    assert.equal(findTopLevelFolder(subfolder), realpathSync(fixture.repo));
}

function assertReadReasonReturnsReasonOfBlock() {
    const output = JSON.stringify({ decision: "block", reason: "the reason" });
    // A block decision gives its reason.
    assert.equal(readReason(output), "the reason");
}

function assertReadReasonThrowsWhenDecisionIsNotBlock() {
    const output = JSON.stringify({ decision: "approve", reason: "the reason" });
    function readReasonOfApproval() {
        readReason(output);
    }
    // Any other decision throws.
    assert.throws(readReasonOfApproval);
}

function assertReadReasonThrowsOnEmptyOutput() {
    function readReasonOfEmptyOutput() {
        readReason("");
    }
    // Empty output is not JSON, so it throws.
    assert.throws(readReasonOfEmptyOutput);
}

function assertSleepPastNextSecondWaitsOverOneSecond() {
    const startTime = Date.now();
    sleepPastNextSecond();
    // The wait lasts at least one second.
    assert.ok(Date.now() - startTime >= 1000);
}

function assertRunHookPrintsNothingForQuietChat() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    // No commit was made, so the hook prints nothing.
    assert.equal(runHook(fixture), "");
}

function assertRunHookBlocksForCommitOfTheChat() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = makeCommitInChat(fixture, fixture.repo, "second.txt");
    // The hook output is a block that names the commit.
    assert.ok(readReason(runHook(fixture)).includes(commitHash));
}

function assertRunHookPrintsNothingWithoutTaskListId() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommitInChat(fixture, fixture.repo, "second.txt");
    // With a null task list id, the hook prints nothing.
    assert.equal(runHook(fixture, {}, null), "");
}

function assertRunHookAppliesPayloadOverrides() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommitInChat(fixture, fixture.repo, "second.txt");
    // A forced continuation makes the hook print nothing.
    assert.equal(runHook(fixture, { stop_hook_active: true }), "");
}

function assertAssertBlocksWithCommitPassesForNamedCommit() {
    const output = JSON.stringify({ decision: "block", reason: "commit abc1234 work" });
    // The reason names the hash, so nothing throws.
    assertBlocksWithCommit(output, "abc1234");
}

function assertAssertBlocksWithCommitThrowsForOtherCommit() {
    const output = JSON.stringify({ decision: "block", reason: "commit abc1234 work" });
    function assertBlocksWithOtherCommit() {
        assertBlocksWithCommit(output, "ffffff0");
    }
    // The reason does not name the hash, so it throws.
    assert.throws(assertBlocksWithOtherCommit);
}

test("test_runGit_returns_trimmed_output", assertRunGitReturnsTrimmedOutput);
test("test_runGit_throws_on_bad_command", assertRunGitThrowsOnBadCommand);
test("test_makeCommit_returns_short_hash_of_head", assertMakeCommitReturnsShortHashOfHead);
test("test_makeCommit_writes_file_with_its_own_name", assertMakeCommitWritesFileWithItsOwnName);
test("test_makeCommit_uses_given_message", assertMakeCommitUsesGivenMessage);
test("test_makeCommit_default_message_names_the_file", assertMakeCommitDefaultMessageNamesTheFile);
test("test_setUpFixture_creates_repo_with_one_commit", assertSetUpFixtureCreatesRepoWithOneCommit);
test("test_setUpFixture_writes_task_with_given_status", assertSetUpFixtureWritesTaskWithGivenStatus);
test("test_setUpFixture_does_not_create_transcript", assertSetUpFixtureDoesNotCreateTranscript);
test("test_setUpFixture_gives_each_call_its_own_folder", assertSetUpFixtureGivesEachCallItsOwnFolder);
test("test_writeTranscript_creates_empty_file", assertWriteTranscriptCreatesEmptyFile);
test("test_recordToolCall_appends_use_line_and_result_line", assertRecordToolCallAppendsUseLineAndResultLine);
test("test_recordToolCall_links_result_to_use_by_id", assertRecordToolCallLinksResultToUseById);
test("test_recordToolCall_gives_each_call_its_own_id", assertRecordToolCallGivesEachCallItsOwnId);
test("test_recordToolCall_defaults_to_no_error", assertRecordToolCallDefaultsToNoError);
test("test_recordToolCall_marks_error_result", assertRecordToolCallMarksErrorResult);
test("test_recordToolCall_uses_given_use_line_type", assertRecordToolCallUsesGivenUseLineType);
test("test_recordCommitInChat_writes_hash_in_result", assertRecordCommitInChatWritesHashInResult);
test("test_recordEditInChat_writes_edit_of_file_path", assertRecordEditInChatWritesEditOfFilePath);
test("test_makeCommitInChat_records_the_returned_hash", assertMakeCommitInChatRecordsTheReturnedHash);
test("test_makeCommitInChat_passes_the_message", assertMakeCommitInChatPassesTheMessage);
test("test_findTopLevelFolder_returns_repo_folder", assertFindTopLevelFolderReturnsRepoFolder);
test("test_findTopLevelFolder_from_subfolder_returns_repo_folder", assertFindTopLevelFolderFromSubfolderReturnsRepoFolder);
test("test_readReason_returns_reason_of_block", assertReadReasonReturnsReasonOfBlock);
test("test_readReason_throws_when_decision_is_not_block", assertReadReasonThrowsWhenDecisionIsNotBlock);
test("test_readReason_throws_on_empty_output", assertReadReasonThrowsOnEmptyOutput);
test("test_sleepPastNextSecond_waits_over_one_second", assertSleepPastNextSecondWaitsOverOneSecond);
test("test_runHook_prints_nothing_for_quiet_chat", assertRunHookPrintsNothingForQuietChat);
test("test_runHook_blocks_for_commit_of_the_chat", assertRunHookBlocksForCommitOfTheChat);
test("test_runHook_prints_nothing_without_task_list_id", assertRunHookPrintsNothingWithoutTaskListId);
test("test_runHook_applies_payload_overrides", assertRunHookAppliesPayloadOverrides);
test("test_assertBlocksWithCommit_passes_for_named_commit", assertAssertBlocksWithCommitPassesForNamedCommit);
test("test_assertBlocksWithCommit_throws_for_other_commit", assertAssertBlocksWithCommitThrowsForOtherCommit);
