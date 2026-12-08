import { test, type TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getFakeBusyThenIdleChatProgram, getFakeTwoLineInputChatProgram,createTemporaryFolder, executeInBun, launchPane } from "./chatTestHelpers.ts";

function waitForFileToExist(file: string): void {
    for (let waited = 0; waited < 50; waited++) {
        const fileExists = existsSync(file);
        if (fileExists)
            break;
        spawnSync("sleep", ["0.1"]);
    }
    assert.equal(existsSync(file), true);
}

function launchFakeChatAndWaitUntilItRuns(t: TestContext, paneName: string, programFileName: string, programText: string, markerFileName: string): { pane: string; markerFile: string } {
    const testFolder = createTemporaryFolder();
    const markerFile = join(testFolder, markerFileName);
    const programFile = join(testFolder, programFileName);
    writeFileSync(programFile, programText);
    const { pane } = launchPane(t, paneName, ["node", programFile, markerFile]);
    waitForFileToExist(markerFile);
    return { pane, markerFile };
}

function getFirstPromptLine(screenText: string): string | undefined {
    const promptLines: string[] = [];
    for (const screenLine of screenText.split("\n")) {
        const startsWithPrompt = screenLine.startsWith("❯");
        if (startsWithPrompt)
            promptLines.push(screenLine);
    }
    return promptLines[0];
}

function test_waitForIdleChat_returns_for_an_idle_pane(t: TestContext): void {
    // Scenario: an empty box is idle.  Step 1: start a pane that prints an empty box and waits.
    const { pane } = launchPane(t, "idle", ["sh", "-c", "printf '❯ \\n'; sleep 60"]);
    // Step 2: wait for idle with 5 seconds, in a child process.
    const code = `import { waitForIdleChat } from "./shared/chatPane.ts"; waitForIdleChat(${JSON.stringify(pane)}, "test chat", 5);`;
    const wait = executeInBun(code);
    // Step 3: the call returns without an error.
    assert.equal(wait.status, 0, wait.stderr);
}

function test_waitForIdleChat_throws_when_the_input_box_holds_text_after_the_wait(t: TestContext): void {
    // Scenario: text in the box is not idle.  Step 1: start a pane with text in the box.
    const { pane } = launchPane(t, "holdsText", ["sh", "-c", "printf '❯ hello\\n'; sleep 60"]);
    // Step 2: wait for idle with 1 second, in a child process.
    const code = `import { waitForIdleChat } from "./shared/chatPane.ts"; waitForIdleChat(${JSON.stringify(pane)}, "test chat", 1);`;
    const wait = executeInBun(code);
    // Step 3: the call fails with the not idle error.
    assert.notEqual(wait.status, 0);
    assert.match(wait.stderr, /is not idle/);
}

function test_waitForIdleChat_returns_for_a_pane_that_shows_only_a_dim_suggestion(t: TestContext): void {
    // Scenario: a dim suggestion alone is idle.  Step 1: start a pane that prints a dim suggestion line.
    const { pane } = launchPane(t, "dimSuggestion", ["sh", "-c", "printf '\\033[39m❯\\302\\240\\033[2mit still crashes: <paste error>\\033[0m\\n'; sleep 60"]);
    // Step 2: wait for idle with 5 seconds, in a child process.
    const code = `import { waitForIdleChat } from "./shared/chatPane.ts"; waitForIdleChat(${JSON.stringify(pane)}, "test chat", 5);`;
    const wait = executeInBun(code);
    // Step 3: the call returns without an error.
    assert.equal(wait.status, 0, wait.stderr);
}

function test_waitForIdleChat_throws_at_once_for_a_missing_pane(t: TestContext): void {
    // Scenario: a missing pane makes the wait fail at once.  Step 1: start a session so tmux runs.
    launchPane(t, "idleMissing", ["sleep", "60"]);
    // Step 2: wait for idle on the pane %999999 with 600 seconds, in a child process. Measure the time.
    const code = `import { waitForIdleChat } from "./shared/chatPane.ts"; waitForIdleChat("%999999", "gone chat", 600);`;
    const startTime = Date.now();
    const wait = executeInBun(code);
    const elapsedMilliseconds = Date.now() - startTime;
    // Step 3: the call fails with the does not exist error, in less than 10 seconds.
    assert.notEqual(wait.status, 0);
    assert.match(wait.stderr, /does not exist/);
    assert.ok(elapsedMilliseconds < 10000, `took ${elapsedMilliseconds} ms`);
}

function test_waitForIdleChatAndClearInputBox_clears_a_two_line_input_box(t: TestContext): void {
    // Scenario: the wait clears a two line box.  Step 1: start a fake chat with two input lines.
    const { pane, markerFile } = launchFakeChatAndWaitUntilItRuns(t, "clear-box", "fakeTwoLineInputChat.cjs", getFakeTwoLineInputChatProgram(),"received.txt");
    spawnSync("sleep", ["0.5"]);
    // Step 2: wait for idle and clear the input box with 30 seconds, in a child process.
    const code = `import { waitForIdleChatAndClearInputBox } from "./shared/chatPane.ts"; waitForIdleChatAndClearInputBox(${JSON.stringify(pane)}, "fake chat", 30);`;
    const wait = executeInBun(code);
    assert.equal(wait.status, 0, wait.stderr);
    // Step 3: the line that starts with the prompt holds nothing after the prompt.
    const capture = spawnSync("tmux", ["capture-pane", "-p", "-t", pane], { encoding: "utf8" });
    assert.equal(capture.status, 0, capture.stderr);
    const promptLine = getFirstPromptLine(capture.stdout);
    assert.notEqual(promptLine, undefined);
    assert.equal(promptLine!.slice("❯".length).trim(), "");
    // Step 4: the fake chat received the Ctrl-U byte.
    assert.ok(readFileSync(markerFile, "utf8").includes("\x15"));
}

function test_waitForIdleChatAndClearInputBox_throws_at_once_for_a_missing_pane(t: TestContext): void {
    // Scenario: a missing pane makes the wait fail at once.  Step 1: start a session so tmux runs.
    launchPane(t, "clearMissing", ["sleep", "60"]);
    // Step 2: wait on the pane %999999 with 600 seconds, in a child process. Measure the time.
    const code = `import { waitForIdleChatAndClearInputBox } from "./shared/chatPane.ts"; waitForIdleChatAndClearInputBox("%999999", "gone chat", 600);`;
    const startTime = Date.now();
    const wait = executeInBun(code);
    const elapsedMilliseconds = Date.now() - startTime;
    // Step 3: the call fails with the does not exist error, in less than 10 seconds.
    assert.notEqual(wait.status, 0);
    assert.match(wait.stderr, /does not exist/);
    assert.ok(elapsedMilliseconds < 10000, `took ${elapsedMilliseconds} ms`);
}

function test_waitForIdleChatAndClearInputBox_keeps_waiting_with_no_time_limit(t: TestContext): void {
    // Scenario: an infinite wait outlasts the busy phase.  Step 1: start a fake chat busy for 3 seconds.
    const { pane } = launchFakeChatAndWaitUntilItRuns(t, "no-limit", "fakeBusyThenIdleChat.cjs", getFakeBusyThenIdleChatProgram(),"started.txt");
    // Step 2: wait with an infinite wait time, in a child process. Measure the time.
    const code = `import { waitForIdleChatAndClearInputBox } from "./shared/chatPane.ts"; waitForIdleChatAndClearInputBox(${JSON.stringify(pane)}, "busy chat", Number.POSITIVE_INFINITY);`;
    const startTime = Date.now();
    const wait = executeInBun(code);
    const elapsedMilliseconds = Date.now() - startTime;
    // Step 3: the call succeeds, and it waited through the busy phase.
    assert.equal(wait.status, 0, wait.stderr);
    assert.ok(elapsedMilliseconds >= 2000, `took ${elapsedMilliseconds} ms`);
}

function test_waitForIdleChatAndClearInputBox_gives_up_at_a_short_limit(t: TestContext): void {
    // Scenario: a 1 second wait fails on a 3 second busy chat.  Step 1: start the fake chat.
    const { pane } = launchFakeChatAndWaitUntilItRuns(t, "short-limit", "fakeBusyThenIdleChat.cjs", getFakeBusyThenIdleChatProgram(),"started.txt");
    // Step 2: wait with 1 second, in a child process.
    const code = `import { waitForIdleChatAndClearInputBox } from "./shared/chatPane.ts"; waitForIdleChatAndClearInputBox(${JSON.stringify(pane)}, "busy chat", 1);`;
    const wait = executeInBun(code);
    // Step 3: the call fails with the is not idle error.
    assert.notEqual(wait.status, 0);
    assert.match(wait.stderr, /is not idle/);
}

test("test_waitForIdleChat_returns_for_an_idle_pane", test_waitForIdleChat_returns_for_an_idle_pane);
test("test_waitForIdleChat_throws_when_the_input_box_holds_text_after_the_wait", test_waitForIdleChat_throws_when_the_input_box_holds_text_after_the_wait);
test("test_waitForIdleChat_returns_for_a_pane_that_shows_only_a_dim_suggestion", test_waitForIdleChat_returns_for_a_pane_that_shows_only_a_dim_suggestion);
test("test_waitForIdleChat_throws_at_once_for_a_missing_pane", test_waitForIdleChat_throws_at_once_for_a_missing_pane);
test("test_waitForIdleChatAndClearInputBox_clears_a_two_line_input_box", test_waitForIdleChatAndClearInputBox_clears_a_two_line_input_box);
test("test_waitForIdleChatAndClearInputBox_throws_at_once_for_a_missing_pane", test_waitForIdleChatAndClearInputBox_throws_at_once_for_a_missing_pane);
test("test_waitForIdleChatAndClearInputBox_keeps_waiting_with_no_time_limit", test_waitForIdleChatAndClearInputBox_keeps_waiting_with_no_time_limit);
test("test_waitForIdleChatAndClearInputBox_gives_up_at_a_short_limit", test_waitForIdleChatAndClearInputBox_gives_up_at_a_short_limit);
