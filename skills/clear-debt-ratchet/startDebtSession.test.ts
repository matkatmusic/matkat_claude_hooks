import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findCall, getFakeOverseerPane, launchWithRecordingSteps, listCallNames, readWordAfter } from "./startDebtSessionTestHelpers.ts";

test("test_launchDebtSession_calls_the_steps_in_order", () => {
    // Scenario: a valid count starts a session.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the steps ran in the order of the job.
    const expectedOrder = ["findGitRoot", "isSessionTaken", "launchClaudeTmux", "openWalkerLogPane", "findOverseerPane", "waitForChatReady", "sendTextToChat", "spawnWatcher"];
    assert.deepEqual(listCallNames(launched.calls), expectedOrder);
});

test("test_launchDebtSession_starts_claude_tmux_with_the_helper_count", () => {
    // Scenario: the count is 3.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the claude-tmux words hold --numHelpers 3.
    const commandWords = findCall(launched.calls, "launchClaudeTmux").args[0] as string[];
    assert.equal(readWordAfter(commandWords, "--numHelpers"), "3");
});

test("test_launchDebtSession_starts_claude_tmux_with_the_model_sonnet", () => {
    // Scenario: a session starts.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the claude-tmux words hold --model sonnet.
    const commandWords = findCall(launched.calls, "launchClaudeTmux").args[0] as string[];
    assert.equal(readWordAfter(commandWords, "--model"), "sonnet");
});

test("test_launchDebtSession_starts_claude_tmux_with_the_session_name", () => {
    // Scenario: a session starts.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the claude-tmux words hold --name with the returned session name.
    const commandWords = findCall(launched.calls, "launchClaudeTmux").args[0] as string[];
    assert.equal(readWordAfter(commandWords, "--name"), launched.sessionName);
});

test("test_launchDebtSession_starts_claude_tmux_in_the_git_root_folder", () => {
    // Scenario: the git root is /work/my.repo.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: claude-tmux starts in the git root folder.
    assert.equal(findCall(launched.calls, "launchClaudeTmux").args[1], "/work/my.repo");
});

test("test_launchDebtSession_waits_for_the_overseer_chat_in_the_first_pane", () => {
    // Scenario: the overseer pane is found.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the ready check gets the overseer pane and the first chat name.
    const readyArguments = findCall(launched.calls, "waitForChatReady").args;
    assert.deepEqual(readyArguments, [getFakeOverseerPane(),`${launched.sessionName} 1`]);
});

test("test_launchDebtSession_sends_the_prompt_to_the_overseer_pane", () => {
    // Scenario: the overseer is ready.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the prompt goes to the overseer pane and the first chat name.
    const sendArguments = findCall(launched.calls, "sendTextToChat").args;
    assert.deepEqual(sendArguments.slice(0, 2), [getFakeOverseerPane(),`${launched.sessionName} 1`]);
});

test("test_launchDebtSession_prompt_holds_the_diagram_path", () => {
    // Scenario: a session starts.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the prompt names the main diagram path.
    const promptText = findCall(launched.calls, "sendTextToChat").args[2] as string;
    assert.ok(promptText.includes("/diagramWalker/diagrams/debtRatchetRunHelpers.mmd"));
});

test("test_launchDebtSession_prompt_holds_the_git_root", () => {
    // Scenario: the git root is /work/my.repo.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the prompt holds the repoFolder value.
    const promptText = findCall(launched.calls, "sendTextToChat").args[2] as string;
    assert.ok(promptText.includes("repoFolder=/work/my.repo"));
});

test("test_launchDebtSession_prompt_holds_the_helper_count", () => {
    // Scenario: the count is 3.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the prompt holds the helperCount value.
    const promptText = findCall(launched.calls, "sendTextToChat").args[2] as string;
    assert.ok(promptText.includes("helperCount=3"));
});

test("test_launchDebtSession_prompt_holds_the_session_name_as_the_walk_name", () => {
    // Scenario: a session starts.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the prompt holds the session name.
    const promptText = findCall(launched.calls, "sendTextToChat").args[2] as string;
    assert.ok(promptText.includes(` ${launched.sessionName} `));
});

test("test_launchDebtSession_starts_the_watcher_with_the_session_name_and_git_root", () => {
    // Scenario: a session starts.  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps(3);
    // Step 2: the watcher gets the session name and the git root.
    assert.deepEqual(findCall(launched.calls, "spawnWatcher").args, [launched.sessionName, "/work/my.repo"]);
});

test("test_launchDebtSession_accepts_a_count_given_as_text", () => {
    // Scenario: the count is the text "4".  Step 1: launch with recording steps.
    const launched = launchWithRecordingSteps("4");
    // Step 2: claude-tmux gets the number 4.
    const commandWords = findCall(launched.calls, "launchClaudeTmux").args[0] as string[];
    assert.equal(readWordAfter(commandWords, "--numHelpers"), "4");
});

