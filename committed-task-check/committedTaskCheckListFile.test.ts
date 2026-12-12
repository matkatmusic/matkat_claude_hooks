import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { createCommit, createCommitInChat, executeHook, readReason, setUpFixture, waitPastNextSecond, writeTranscript } from "./committedTaskCheckFixture.ts";
import { executeHookAllowingFailure, getCommitListPath, readCommitList } from "./committedTaskCheckListFileTestHelpers.ts";

test("test_message_names_the_list_file_and_not_the_commit", () => {
    // Scenario: the chat makes a commit and a task is pending.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    const reason = readReason(executeHook(fixture));
    // The message holds the file path, not the commit and not its file.
    assert.ok(reason.includes(getCommitListPath(fixture)));
    assert.ok(!reason.includes(commitHash));
    assert.ok(!reason.includes("second.txt"));
    // The file holds the commit and its file.
    assert.ok(readCommitList(fixture).includes(commitHash));
    assert.ok(readCommitList(fixture).includes("second.txt"));
});

test("test_missing_state_folder_is_made_for_the_list_file", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    assert.equal(existsSync(fixture.stateDir), false);
    executeHook(fixture);
    // The folder and the file exist after the first firing.
    assert.ok(existsSync(getCommitListPath(fixture)));
});

test("test_second_firing_overwrites_the_list_file", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const firstHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    executeHook(fixture);
    waitPastNextSecond();
    const secondHash = createCommitInChat(fixture, fixture.repo, "third.txt");
    executeHook(fixture);
    // The file holds only the second list.
    assert.ok(readCommitList(fixture).includes(secondHash));
    assert.ok(!readCommitList(fixture).includes(firstHash));
});

test("test_empty_list_leaves_the_old_list_file_unchanged", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    executeHook(fixture);
    const oldListText = readCommitList(fixture);
    waitPastNextSecond();
    // Only another chat makes the next commit, so the list of this chat is empty.
    createCommit(fixture.repo, "third.txt");
    assert.equal(executeHook(fixture), "");
    assert.equal(readCommitList(fixture), oldListText);
});

test("test_no_open_task_writes_no_list_file", () => {
    const fixture = setUpFixture("completed");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    assert.equal(executeHook(fixture), "");
    assert.equal(existsSync(getCommitListPath(fixture)), false);
});

test("test_stop_hook_active_writes_no_list_file", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    executeHook(fixture, { stop_hook_active: true });
    assert.equal(existsSync(getCommitListPath(fixture)), false);
});

test("test_failed_file_write_keeps_the_commit_for_the_next_firing", () => {
    // Scenario: a folder sits where the list file must go, so the write throws.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    mkdirSync(getCommitListPath(fixture), { recursive: true });
    const failedRun = executeHookAllowingFailure(fixture);
    assert.notEqual(failedRun.status, 0);
    rmSync(getCommitListPath(fixture), { recursive: true });
    // The next firing still lists the commit.
    executeHook(fixture);
    assert.ok(readCommitList(fixture).includes(commitHash));
});
