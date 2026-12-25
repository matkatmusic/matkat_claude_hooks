import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeWatcherOnEndedWalk, executeWatcherOnRunningWalk, executeWatcherWithNoRunFile } from "./watchDebtSessionTestHelpers.ts";
import { EndedWalkCase, executeWatcherKeepingOutput, executeWatcherOnRunFileText, executeWatcherWithNewerWalk, executeWatcherWithOldEndedRunFile } from "./watchDebtSessionWalksTestHelpers.ts";

test("test_waitForDebtWalkEnd_prints_the_result_and_that_a_complete_session_is_closed", async () => {
    const watched = await executeWatcherKeepingOutput("B_EXIT_COMPLETE", EndedWalkCase.Plain);
    assert.match(watched.output, /walk-a result text\nsecond result line/);
    assert.match(watched.output, /is closed/);
    assert.doesNotMatch(watched.output, /tmux attach/);
});

test("test_waitForDebtWalkEnd_prints_the_result_and_the_attach_command_for_a_stuck_walk", async () => {
    const watched = await executeWatcherKeepingOutput("B_EXIT_DEBT_IS_STUCK", EndedWalkCase.Plain);
    assert.match(watched.output, /walk-a result text/);
    assert.match(watched.output, /tmux attach -t debt-test-abc123/);
    assert.equal(watched.isSessionOpen, true);
});

test("test_waitForDebtWalkEnd_prints_the_result_when_the_walk_closed_the_session_first", async () => {
    const watched = await executeWatcherKeepingOutput("B_EXIT_COMPLETE", EndedWalkCase.SessionClosedByWalk);
    assert.match(watched.output, /walk-a result text/);
});

test("test_waitForDebtWalkEnd_waits_for_a_late_stop_file", async () => {
    const watched = await executeWatcherKeepingOutput("B_EXIT_COMPLETE", EndedWalkCase.LateStopFile);
    assert.match(watched.output, /walk-a result text/);
});

test("test_waitForDebtWalkEnd_throws_and_names_a_stop_file_that_does_not_come", async () => {
    await assert.rejects(executeWatcherKeepingOutput("B_EXIT_COMPLETE", EndedWalkCase.NoStopFile), /walk-a-stop\.md/);
});

test("test_waitForDebtWalkEnd_closes_the_session_when_the_walk_ended_complete", async () => {
    // Scenario: the run file shows an ended walk at B_EXIT_COMPLETE.  Step 1: run the watcher on a private tmux session.
    const isSessionOpenAfterWatcher = await executeWatcherOnEndedWalk("B_EXIT_COMPLETE");
    // Step 2: the session is closed.
    assert.equal(isSessionOpenAfterWatcher, false);
});

test("test_waitForDebtWalkEnd_keeps_the_session_when_the_walk_ended_stuck", async () => {
    // Scenario: the run file shows an ended walk at B_EXIT_DEBT_IS_STUCK.  Step 1: run the watcher on a private tmux session.
    const isSessionOpenAfterWatcher = await executeWatcherOnEndedWalk("B_EXIT_DEBT_IS_STUCK");
    // Step 2: the session is still open.
    assert.equal(isSessionOpenAfterWatcher, true);
});

test("test_waitForDebtWalkEnd_keeps_polling_while_the_walk_has_not_ended", async () => {
    // Scenario: the run file shows a walk that has not ended.  Step 1: run the watcher for six poll times.
    const watched = await executeWatcherOnRunningWalk();
    // Step 2: the watcher has not returned and the session is open.
    assert.equal(watched.hasReturnedWhileWalking, false);
    assert.equal(watched.isOpenWhileWalking, true);
});

test("test_waitForDebtWalkEnd_returns_when_the_session_closes_during_a_walk", async () => {
    // Scenario: a walk has not ended and the user closes the session.  Step 1: run the watcher, then close the session.
    const watched = await executeWatcherOnRunningWalk();
    // Step 2: the watcher has returned.
    assert.equal(watched.hasReturnedAfterClose, true);
});

test("test_waitForDebtWalkEnd_keeps_polling_when_no_run_file_exists", async () => {
    // Scenario: the run folder does not exist.  Step 1: run the watcher for six poll times.
    const watched = await executeWatcherWithNoRunFile();
    // Step 2: the watcher has not returned and the session is open.
    assert.equal(watched.hasReturnedWhileWalking, false);
    assert.equal(watched.isOpenWhileWalking, true);
});

test("test_waitForDebtWalkEnd_returns_when_the_session_closes_with_no_run_file", async () => {
    // Scenario: no run file exists and the user closes the session.  Step 1: run the watcher, then close the session.
    const watched = await executeWatcherWithNoRunFile();
    // Step 2: the watcher has returned.
    assert.equal(watched.hasReturnedAfterClose, true);
});

test("test_waitForDebtWalkEnd_closes_the_session_when_a_run_file_appears_later", async () => {
    // Scenario: no run file exists at the start and an ended walk appears one poll later.  Step 1: run the watcher.
    const isSessionOpenAfterWatcher = await executeWatcherOnEndedWalk("B_EXIT_COMPLETE");
    // Step 2: the session is closed.
    assert.equal(isSessionOpenAfterWatcher, false);
});

test("test_waitForDebtWalkEnd_ignores_a_run_file_older_than_the_watcher", async () => {
    // Scenario: an ended complete run file is older than the watcher start.  Step 1: run the watcher for six poll times.
    const watched = await executeWatcherWithOldEndedRunFile();
    // Step 2: the watcher has not returned and the session is open.
    assert.equal(watched.hasReturnedWhileWalking, false);
    assert.equal(watched.isOpenWhileWalking, true);
});

test("test_waitForDebtWalkEnd_follows_the_newest_run_file_not_ended", async () => {
    // Scenario: an older run file ended complete and a newer run file with a new name has not ended.  Step 1: run the watcher.
    const watched = await executeWatcherWithNewerWalk();
    // Step 2: the watcher ignores the older file and keeps the session open.
    assert.equal(watched.hasReturnedWhileWalking, false);
    assert.equal(watched.isOpenWhileWalking, true);
});

test("test_waitForDebtWalkEnd_closes_the_session_when_the_newest_run_file_ends_complete", async () => {
    // Scenario: the newer run file with a new name ends complete.  Step 1: run the watcher through both walks.
    const watched = await executeWatcherWithNewerWalk();
    // Step 2: the session is closed.
    assert.equal(watched.isOpenAfterNewWalkEnds, false);
});

test("test_waitForDebtWalkEnd_throws_for_a_run_file_that_is_not_json", async () => {
    // Scenario: the run file holds text that is not JSON.  Step 1: run the watcher.  Step 2: the watcher throws.
    await assert.rejects(executeWatcherOnRunFileText('[{"isEnded": tr'));
});

test("test_waitForDebtWalkEnd_throws_for_a_run_file_without_the_end_fields", async () => {
    // Scenario: the run file is JSON with no isEnded field.  Step 1: run the watcher.  Step 2: the watcher throws.
    await assert.rejects(executeWatcherOnRunFileText('[{"currentBlock": "B_EXIT_COMPLETE"}]'));
});
