import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openTrackerOfPane } from "./singleChatTracker.ts";
import { createTrackerTestSession, removeGlobalHooksOfFolder, countGlobalHookLinesOfFolder } from "./singleChatTrackerPaneTestHelpers.ts";

test("test_openTrackerOfPane_creates_an_empty_tracker_in_the_project_folder", (t: TestContext): void => {
    // Scenario: a tmux session has no tracker yet.  Step 1: make the project folder and the tmux session.
    const projectFolder = mkdtempSync(join(tmpdir(), "claude-tmux-project-"));
    t.after(removeGlobalHooksOfFolder.bind(null, projectFolder));
    const { pane } = createTrackerTestSession(t, "creates");
    // Step 2: open the tracker of the pane.
    const trackerPath = openTrackerOfPane(pane, projectFolder);
    // Step 3: check that the path is in the tmux-sessions folder and ends with .json.
    assert.ok(trackerPath.startsWith(`${projectFolder}/.claude_hooks/tmux-sessions/`));
    assert.ok(trackerPath.endsWith(".json"));
    // Step 4: check that the file holds {}.
    assert.deepEqual(JSON.parse(readFileSync(trackerPath, "utf8")), {});
});

test("test_openTrackerOfPane_returns_the_same_tracker_on_a_second_call", (t: TestContext): void => {
    // Scenario: the tracker of a session is already open.  Step 1: make the project folder and the tmux session.
    const projectFolder = mkdtempSync(join(tmpdir(), "claude-tmux-project-"));
    t.after(removeGlobalHooksOfFolder.bind(null, projectFolder));
    const { pane } = createTrackerTestSession(t, "second");
    // Step 2: open the tracker twice for the same pane.
    const firstPath = openTrackerOfPane(pane, projectFolder);
    const secondPath = openTrackerOfPane(pane, projectFolder);
    // Step 3: check that both paths are equal.
    assert.equal(secondPath, firstPath);
});

test("test_openTrackerOfPane_tracker_is_removed_when_the_tmux_session_ends", (t: TestContext): void => {
    // Scenario: a tmux session has a tracker file.  Step 1: make the project folder and the tmux session.
    const projectFolder = mkdtempSync(join(tmpdir(), "claude-tmux-project-"));
    t.after(removeGlobalHooksOfFolder.bind(null, projectFolder));
    const { pane, sessionName } = createTrackerTestSession(t, "removed");
    // Step 2: open the tracker and check that the file exists.
    const trackerPath = openTrackerOfPane(pane, projectFolder);
    assert.equal(existsSync(trackerPath), true);
    // Step 3: end the tmux session and wait one second for the hook.
    spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
    spawnSync("sleep", ["1"]);
    // Step 4: check that the file is gone.
    assert.equal(existsSync(trackerPath), false);
});

test("test_openTrackerOfPane_adds_one_cleanup_hook_for_two_sessions_in_one_folder", (t: TestContext): void => {
    // Scenario: two tmux sessions use the same project folder.  Step 1: make the project folder and both tmux sessions.
    const projectFolder = mkdtempSync(join(tmpdir(), "claude-tmux-project-"));
    t.after(removeGlobalHooksOfFolder.bind(null, projectFolder));
    const firstSession = createTrackerTestSession(t, "hookone");
    const secondSession = createTrackerTestSession(t, "hooktwo");
    // Step 2: open the tracker of each pane.
    openTrackerOfPane(firstSession.pane, projectFolder);
    openTrackerOfPane(secondSession.pane, projectFolder);
    // Step 3: check that the global hooks hold exactly one line for the project folder.
    assert.equal(countGlobalHookLinesOfFolder(projectFolder), 1);
});

test("test_openTrackerOfPane_makes_a_new_tracker_when_the_stored_file_is_gone", (t: TestContext): void => {
    // Scenario: the tmux session holds a tracker path, but the file is gone. Step 1: make folder and session.
    const projectFolder = mkdtempSync(join(tmpdir(), "claude-tmux-project-"));
    t.after(removeGlobalHooksOfFolder.bind(null, projectFolder));
    const { pane } = createTrackerTestSession(t, "gone");
    // Step 2: open the tracker, then delete the tracker file.
    const firstPath = openTrackerOfPane(pane, projectFolder);
    rmSync(firstPath);
    // Step 3: open the tracker of the same pane again.
    const secondPath = openTrackerOfPane(pane, projectFolder);
    // Step 4: check that the path is the same, the file exists, and it holds {}.
    assert.equal(secondPath, firstPath);
    assert.equal(existsSync(secondPath), true);
    assert.equal(readFileSync(secondPath, "utf8"), "{}\n");
});
