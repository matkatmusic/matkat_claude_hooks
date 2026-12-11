import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { sendHandoffCommandToFakeChat } from "./chatSwapSendAfterHandoffTestHelpers.ts";

test("test_sendHandoffCommandAndWaitForFile_does_not_return_while_the_chat_is_busy", (t) => {
    // Scenario: the chat writes the file and stays busy 12 seconds.  Step 1: send the command to that chat.
    const { send, receivedFile } = sendHandoffCommandToFakeChat(t, "busyThenIdle", 60);
    // Step 2: the call succeeds, and the chat finished its work before the call returned.
    assert.equal(send.status, 0, send.stderr);
    assert.equal(existsSync(`${receivedFile}.finished`), true);
});

test("test_sendHandoffCommandAndWaitForFile_erases_unsent_text_and_returns", (t) => {
    // Scenario: unsent text is in the box when the file appears.  Step 1: send the command to that chat.
    const { send, pane, handoffFilePath } = sendHandoffCommandToFakeChat(t, "unsentText", 30);
    // Step 2: the call returns the path.
    assert.equal(send.status, 0, send.stderr);
    assert.equal(JSON.parse(send.stdout.trim()), handoffFilePath);
    // Step 3: the screen of the chat no longer shows the unsent text.
    const screen = spawnSync("tmux", ["capture-pane", "-p", "-t", pane], { encoding: "utf8" }).stdout;
    assert.equal(screen.includes("unsent words"), false);
});

test("test_sendHandoffCommandAndWaitForFile_throws_when_the_chat_stays_busy", (t) => {
    // Scenario: the chat writes the file and never gets idle.  Step 1: send the command, wait 3 seconds.
    const { send } = sendHandoffCommandToFakeChat(t, "busyForever", 3);
    // Step 2: the call fails with the is not idle error.
    assert.notEqual(send.status, 0);
    assert.match(send.stderr, /is not idle/);
});

test("test_sendHandoffCommandAndWaitForFile_sends_no_extra_keys_to_an_idle_chat", (t) => {
    // Scenario: an idle chat has an empty box when the file appears.  Step 1: send the command.
    const { send, receivedFile } = sendHandoffCommandToFakeChat(t, "idle", 30);
    // Step 2: the call succeeds, and the chat got no Ctrl-E and no Ctrl-U.
    assert.equal(send.status, 0, send.stderr);
    const received = readFileSync(receivedFile, "utf8");
    assert.equal(received.includes("\x05"), false);
    assert.equal(received.includes("\x15"), false);
});
