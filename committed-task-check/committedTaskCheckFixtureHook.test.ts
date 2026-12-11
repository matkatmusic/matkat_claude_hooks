import { test } from "node:test";
import assert from "node:assert/strict";
import { assertBlocksWithCommit, createCommitInChat, executeHook, readReason, setUpFixture, waitPastNextSecond, writeTranscript } from "./committedTaskCheckFixture.ts";

// function assertReadReasonReturnsReasonOfBlock() {
//     const output = JSON.stringify({ decision: "block", reason: "the reason" });
//     // A block decision gives its reason.
//     assert.equal(readReason(output), "the reason");
// }

// function assertReadReasonThrowsWhenDecisionIsNotBlock() {
//     const output = JSON.stringify({ decision: "approve", reason: "the reason" });
//     function readReasonOfApproval() {
//         readReason(output);
//     }
//     // Any other decision throws.
//     assert.throws(readReasonOfApproval);
// }

// function assertReadReasonThrowsOnEmptyOutput() {
//     function readReasonOfEmptyOutput() {
//         readReason("");
//     }
//     // Empty output is not JSON, so it throws.
//     assert.throws(readReasonOfEmptyOutput);
// }

// function assertSleepPastNextSecondWaitsOverOneSecond() {
//     const startTime = Date.now();
//     waitPastNextSecond();
//     // The wait lasts at least one second.
//     assert.ok(Date.now() - startTime >= 1000);
// }

function assertRunHookPrintsNothingForQuietChat() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    // No commit was made, so the hook prints nothing.
    assert.equal(executeHook(fixture), "");
}

function assertRunHookBlocksForCommitOfTheChat() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    // The hook output is a block that names the commit.
    assert.ok(readReason(executeHook(fixture)).includes(commitHash));
}

function assertRunHookPrintsNothingWithoutTaskListId() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    // With a null task list id, the hook prints nothing.
    assert.equal(executeHook(fixture, {}, null), "");
}

function assertRunHookAppliesPayloadOverrides() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    // A forced continuation makes the hook print nothing.
    assert.equal(executeHook(fixture, { stop_hook_active: true }), "");
}

// function assertAssertBlocksWithCommitPassesForNamedCommit() {
//     const output = JSON.stringify({ decision: "block", reason: "commit abc1234 work" });
//     // The reason names the hash, so nothing throws.
//     assertBlocksWithCommit(output, "abc1234");
// }

// function assertAssertBlocksWithCommitThrowsForOtherCommit() {
//     const output = JSON.stringify({ decision: "block", reason: "commit abc1234 work" });
//     function assertBlocksWithOtherCommit() {
//         assertBlocksWithCommit(output, "ffffff0");
//     }
//     // The reason does not name the hash, so it throws.
//     assert.throws(assertBlocksWithOtherCommit);
// }

// test("test_readReason_returns_reason_of_block", assertReadReasonReturnsReasonOfBlock);
// test("test_readReason_throws_when_decision_is_not_block", assertReadReasonThrowsWhenDecisionIsNotBlock);
// test("test_readReason_throws_on_empty_output", assertReadReasonThrowsOnEmptyOutput);
// test("test_sleepPastNextSecond_waits_over_one_second", assertSleepPastNextSecondWaitsOverOneSecond);
test("test_runHook_prints_nothing_for_quiet_chat", assertRunHookPrintsNothingForQuietChat);
test("test_runHook_blocks_for_commit_of_the_chat", assertRunHookBlocksForCommitOfTheChat);
test("test_runHook_prints_nothing_without_task_list_id", assertRunHookPrintsNothingWithoutTaskListId);
test("test_runHook_applies_payload_overrides", assertRunHookAppliesPayloadOverrides);
// test("test_assertBlocksWithCommit_passes_for_named_commit", assertAssertBlocksWithCommitPassesForNamedCommit);
// test("test_assertBlocksWithCommit_throws_for_other_commit", assertAssertBlocksWithCommitThrowsForOtherCommit);
