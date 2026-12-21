import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildLaunchCall, createRecordingSteps, listCallNames } from "./startDebtSessionTestHelpers.ts";

test("test_launchDebtSession_throws_for_the_count_0", () => {
    // Scenario: the count is 0.  Step 1: launch.  Step 2: it throws.
    assert.throws(buildLaunchCall(0, createRecordingSteps()));
});

test("test_launchDebtSession_throws_for_the_count_abc", () => {
    // Scenario: the count is the text abc.  Step 1: launch.  Step 2: it throws.
    assert.throws(buildLaunchCall("abc", createRecordingSteps()));
});

test("test_launchDebtSession_throws_for_the_count_2_5", () => {
    // Scenario: the count is 2.5.  Step 1: launch.  Step 2: it throws.
    assert.throws(buildLaunchCall(2.5, createRecordingSteps()));
});

test("test_launchDebtSession_throws_for_the_count_minus_1", () => {
    // Scenario: the count is -1.  Step 1: launch.  Step 2: it throws.
    assert.throws(buildLaunchCall(-1, createRecordingSteps()));
});

test("test_launchDebtSession_throws_for_the_empty_text_count", () => {
    // Scenario: the count is an empty text.  Step 1: launch.  Step 2: it throws.
    assert.throws(buildLaunchCall("", createRecordingSteps()));
});

test("test_launchDebtSession_runs_no_step_for_an_invalid_count", () => {
    // Scenario: the count is 0 with recording steps.  Step 1: launch and keep the recording.
    const recording = createRecordingSteps();
    assert.throws(buildLaunchCall(0, recording));
    // Step 2: no step ran.
    assert.deepEqual(recording.calls, []);
});

test("test_launchDebtSession_throws_when_the_folder_is_no_git_repo", () => {
    // Scenario: finding the git root fails.  Step 1: launch with a failing git root step.
    const recording = createRecordingSteps({ isGitRootMissing: true });
    assert.throws(buildLaunchCall(2, recording));
    // Step 2: nothing after the git root step ran.
    assert.deepEqual(listCallNames(recording.calls), ["findGitRoot"]);
});

test("test_launchDebtSession_throws_before_claude_tmux_when_the_session_name_exists", () => {
    // Scenario: a tmux session of that name exists.  Step 1: launch.
    const recording = createRecordingSteps({ isSessionTaken: true });
    assert.throws(buildLaunchCall(2, recording));
    // Step 2: claude-tmux did not start.
    assert.deepEqual(listCallNames(recording.calls), ["findGitRoot", "isSessionTaken"]);
});
