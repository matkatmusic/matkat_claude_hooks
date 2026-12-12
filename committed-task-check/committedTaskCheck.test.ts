import { test } from "node:test";
import assert from "node:assert/strict";
import { appendCommitToChat, assertBlocksWithCommit, createCommitInChat, executeGit, executeHook, readListFileNamedInMessage, setUpFixture, waitPastNextSecond, writeTranscript } from "./committedTaskCheckFixture.ts";

test("test_new_commit_with_open_task_blocks", () => {
    // Scenario: the chat makes a commit after it began and a task is pending.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    // The stop is blocked, and the reason names the commit.
    assertBlocksWithCommit(executeHook(fixture), commitHash);
});

test("test_next_stop_without_newer_commit_passes", () => {
    // Scenario: the first stop blocks and moves the marker.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    assertBlocksWithCommit(executeHook(fixture), commitHash);
    // The second stop has no newer commit, so it prints nothing.
    assert.equal(executeHook(fixture), "");
});

test("test_stop_hook_active_passes_and_keeps_marker", () => {
    // Scenario: a commit exists and the stop is a forced continuation.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    // The active stop prints nothing.
    assert.equal(executeHook(fixture, { stop_hook_active: true }), "");
    // The marker did not move, so the next normal stop still blocks.
    assertBlocksWithCommit(executeHook(fixture), commitHash);
});

test("test_first_turn_commit_is_caught_without_marker", () => {
    // Scenario: an old commit exists before the transcript file is created.
    const fixture = setUpFixture("pending");
    const oldCommitHash = executeGit(fixture.repo, ["rev-parse", "--short", "HEAD"]);
    waitPastNextSecond();
    // The transcript is created, then a new commit is made. No marker exists yet.
    writeTranscript(fixture);
    appendCommitToChat(fixture.transcriptPath, oldCommitHash);
    const newCommitHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    // The stop blocks and names the new commit but not the old one.
    const output = executeHook(fixture);
    assert.equal(JSON.parse(output).decision, "block");
    const listText = readListFileNamedInMessage(output);
    assert.ok(listText.includes(newCommitHash));
    assert.ok(!listText.includes(oldCommitHash));
});

test("test_missing_task_list_id_passes", () => {
    // Scenario: a commit and an open task exist, but CLAUDE_CODE_TASK_LIST_ID is not set.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    // The stop prints nothing.
    assert.equal(executeHook(fixture, {}, null), "");
});
