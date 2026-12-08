import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { runInBun, startPane } from "./chatTestHelpers.ts";
import { isChatIdle } from "./chatPane.ts";

function addBackgroundWindow(sessionName: string, command: string[]): string {
    const newWindow = spawnSync("tmux", ["new-window", "-d", "-P", "-F", "#{pane_id}", "-t", `=${sessionName}:`, ...command], { encoding: "utf8" });
    assert.equal(newWindow.status, 0, newWindow.stderr);
    return newWindow.stdout.trim();
}

function listAllPaneIds(): string[] {
    const paneList = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8" });
    assert.equal(paneList.status, 0, paneList.stderr);
    return paneList.stdout.split("\n");
}

function test_isChatIdle_true_for_a_screen_with_an_empty_input_box(): void {
    // Scenario: a finished chat with an empty input box is idle.  Step 1 and 2: give the screen to isChatIdle.
    const isIdle = isChatIdle("✻ Worked for 2m 3s\n\n❯ \n");
    // Step 3: the answer is true.
    assert.equal(isIdle, true);
}

function test_isChatIdle_false_for_a_busy_screen(): void {
    // Scenario: a chat that shows the busy line is not idle.  Step 1 and 2: give the screen to isChatIdle.
    const isIdle = isChatIdle("✻ Thinking… (12s · esc to interrupt)\n❯ \n");
    // Step 3: the answer is false.
    assert.equal(isIdle, false);
}

function test_isChatIdle_false_when_the_input_box_holds_text(): void {
    // Scenario: a chat with text in its input box is not idle.  Step 1 and 2: give the screen to isChatIdle.
    const isIdle = isChatIdle("❯ fix the bug\n");
    // Step 3: the answer is false.
    assert.equal(isIdle, false);
}

function test_closePaneIfOpen_closes_an_open_pane(t: TestContext): void {
    // Scenario: an open pane is closed.  Step 1: start a session, and add a second window with the pane to close.
    const { pane: keepPane, sessionName } = startPane(t, "closeOpen", ["sleep", "60"]);
    const paneToClose = addBackgroundWindow(sessionName, ["sleep", "60"]);
    assert.ok(listAllPaneIds().includes(paneToClose));
    // Step 2: close the pane in a child process.
    const code = `import { closePaneIfOpen } from "./shared/chatPane.ts"; closePaneIfOpen(${JSON.stringify(paneToClose)});`;
    const close = runInBun(code);
    assert.equal(close.status, 0, close.stderr);
    // Step 3: the pane is gone, and the other pane is still open.
    const paneIdsAfter = listAllPaneIds();
    assert.equal(paneIdsAfter.includes(paneToClose), false);
    assert.equal(paneIdsAfter.includes(keepPane), true);
}

function test_closePaneIfOpen_does_nothing_for_a_pane_that_does_not_exist(t: TestContext): void {
    // Scenario: a pane that does not exist is not an error.  Step 1: start a session, so the tmux server runs.
    startPane(t, "closeMissing", ["sleep", "60"]);
    // Step 2: close the pane %999999 in a child process.
    const code = `import { closePaneIfOpen } from "./shared/chatPane.ts"; closePaneIfOpen("%999999");`;
    const close = runInBun(code);
    // Step 3: the call returns without an error.
    assert.equal(close.status, 0, close.stderr);
}

function test_selectWindowOfPane_makes_the_window_of_the_pane_active(t: TestContext): void {
    // Scenario: the window of the given pane becomes active.  Step 1: start a session with two windows. The first is active.
    const { sessionName } = startPane(t, "selectWindow", ["sleep", "60"]);
    const secondWindowPane = addBackgroundWindow(sessionName, ["sleep", "60"]);
    const activeBefore = spawnSync("tmux", ["display-message", "-p", "-t", secondWindowPane, "#{window_active}"], { encoding: "utf8" });
    assert.equal(activeBefore.stdout.trim(), "0");
    // Step 2: select the window of the second pane in a child process.
    const code = `import { selectWindowOfPane } from "./shared/chatPane.ts"; selectWindowOfPane(${JSON.stringify(secondWindowPane)});`;
    const select = runInBun(code);
    assert.equal(select.status, 0, select.stderr);
    // Step 3: the window of the second pane is active.
    const activeAfter = spawnSync("tmux", ["display-message", "-p", "-t", secondWindowPane, "#{window_active}"], { encoding: "utf8" });
    assert.equal(activeAfter.stdout.trim(), "1");
}

function test_isWindowOfPaneActive_is_true_for_the_pane_of_the_active_window(t: TestContext): void {
    // Scenario: the pane of the active window gives true.  Step 1: start a session. Its first window is active.
    const { pane } = startPane(t, "window-active", ["sleep", "60"]);
    // Step 2: ask isWindowOfPaneActive in a child process.
    const code = `import { isWindowOfPaneActive } from "./shared/chatPane.ts"; console.log(JSON.stringify(isWindowOfPaneActive(${JSON.stringify(pane)})));`;
    const check = runInBun(code);
    // Step 3: the call succeeds and the answer is true.
    assert.equal(check.status, 0, check.stderr);
    assert.equal(JSON.parse(check.stdout.trim()), true);
}

function test_isWindowOfPaneActive_is_false_for_the_pane_of_a_background_window(t: TestContext): void {
    // Scenario: the pane of a window that is not active gives false.  Step 1: start a session. Its first window is active.
    const { sessionName } = startPane(t, "window-background", ["sleep", "60"]);
    // Step 2: add a second window in the background and get its pane.
    const backgroundPane = addBackgroundWindow(sessionName, ["sleep", "60"]);
    // Step 3: ask isWindowOfPaneActive in a child process.
    const code = `import { isWindowOfPaneActive } from "./shared/chatPane.ts"; console.log(JSON.stringify(isWindowOfPaneActive(${JSON.stringify(backgroundPane)})));`;
    const check = runInBun(code);
    // Step 4: the call succeeds and the answer is false.
    assert.equal(check.status, 0, check.stderr);
    assert.equal(JSON.parse(check.stdout.trim()), false);
}

test("test_isChatIdle_true_for_a_screen_with_an_empty_input_box", test_isChatIdle_true_for_a_screen_with_an_empty_input_box);
test("test_isChatIdle_false_for_a_busy_screen", test_isChatIdle_false_for_a_busy_screen);
test("test_isChatIdle_false_when_the_input_box_holds_text", test_isChatIdle_false_when_the_input_box_holds_text);
test("test_closePaneIfOpen_closes_an_open_pane", test_closePaneIfOpen_closes_an_open_pane);
test("test_closePaneIfOpen_does_nothing_for_a_pane_that_does_not_exist", test_closePaneIfOpen_does_nothing_for_a_pane_that_does_not_exist);
test("test_selectWindowOfPane_makes_the_window_of_the_pane_active", test_selectWindowOfPane_makes_the_window_of_the_pane_active);
test("test_isWindowOfPaneActive_is_true_for_the_pane_of_the_active_window", test_isWindowOfPaneActive_is_true_for_the_pane_of_the_active_window);
test("test_isWindowOfPaneActive_is_false_for_the_pane_of_a_background_window", test_isWindowOfPaneActive_is_false_for_the_pane_of_a_background_window);
