import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { waitForIdleChatAndClearInputBox } from "./chatPane.ts";
import { sendExitToChat } from "./chatSend.ts";
import { launchChatInUserShell } from "./chatSendResumedTestHelpers.ts";

test("test_swap_of_a_resumed_chat_ends_when_the_chat_process_ends", (t) => {
    // Step 1: start a chat inside a shell.
    const { pane, chatProcessId, shellKeysFile } = launchChatInUserShell(t);
    // Step 2: send /exit. The call returns although the pane stays open.
    sendExitToChat(pane, "test chat", 5, 5, chatProcessId);
    // Step 3: the shell got no key.
    spawnSync("sleep", ["1"]);
    assert.equal(readFileSync(shellKeysFile, "utf8"), "");
});

test("test_input_box_clear_of_an_ended_chat_sends_no_key", (t) => {
    // Step 1: start a chat inside a shell, then end the chat.
    const { pane, chatProcessId, shellKeysFile } = launchChatInUserShell(t);
    spawnSync("tmux", ["send-keys", "-t", pane, "Enter"]);
    spawnSync("sleep", ["1"]);
    // Step 2: clear the input box of that chat. The call returns.
    waitForIdleChatAndClearInputBox(pane, "test chat", 5, chatProcessId);
    // Step 3: the shell got no key.
    spawnSync("sleep", ["1"]);
    assert.equal(readFileSync(shellKeysFile, "utf8"), "");
});
