import { test } from "node:test";
import { strict as assert } from "node:assert";
import { basename } from "node:path";
import { buildWatcherCommand, createRealDebtSessionSteps, readDialogWaitSeconds } from "./debtSessionSteps.ts";
import { createTemporaryFolder, createTemporaryGitRepo, findOverseerPaneOfSessionWithThreeWindows } from "./debtSessionStepsTestHelpers.ts";

test("test_buildWatcherCommand_ends_with_the_session_name_and_the_git_root", () => {
    // Scenario: a watcher command for one session.  Step 1: build the command.
    const commandWords = buildWatcherCommand("debt-repo-abc123", "/work/repo");
    // Step 2: the last two words are the session name and the git root.
    assert.deepEqual(commandWords.slice(-2), ["debt-repo-abc123", "/work/repo"]);
});

test("test_buildWatcherCommand_runs_the_watcher_program_with_bun", () => {
    // Scenario: a watcher command for one session.  Step 1: build the command.
    const commandWords = buildWatcherCommand("debt-repo-abc123", "/work/repo");
    // Step 2: bun runs watchDebtSession.ts.
    assert.equal(commandWords[0], "bun");
    assert.equal(basename(commandWords[1]), "watchDebtSession.ts");
});

test("test_findOverseerPane_returns_the_pane_of_the_first_window", async () => {
    // Scenario: a session with three windows on a private tmux server.  Step 1: find the overseer pane.
    const panes = await findOverseerPaneOfSessionWithThreeWindows();
    // Step 2: it is the pane that the session started with.
    assert.equal(panes.foundPane, panes.firstPane);
});

test("test_findGitRoot_throws_outside_a_git_repo", () => {
    // Scenario: the work folder is no git repo.  Step 1: ask the real steps for the git root.
    const realSteps = createRealDebtSessionSteps(createTemporaryFolder());
    // Step 2: it throws.
    assert.throws(realSteps.findGitRoot);
});

test("test_findGitRoot_returns_the_git_root_of_the_work_folder", () => {
    // Scenario: the work folder is a git repo.  Step 1: ask the real steps for the git root.
    const repoFolder = createTemporaryGitRepo();
    const realSteps = createRealDebtSessionSteps(repoFolder);
    // Step 2: it is the repo folder.
    assert.equal(realSteps.findGitRoot(), repoFolder);
});

test("test_readDialogWaitSeconds_returns_a_positive_number", () => {
    // Scenario: the setting CLAUDE_HOOKS_CLAUDE_TMUX_DIALOG_WAIT_SECONDS exists.  Step 1: read it.
    const dialogWaitSeconds = readDialogWaitSeconds();
    // Step 2: it is a number above 0.
    assert.ok(dialogWaitSeconds > 0);
});
