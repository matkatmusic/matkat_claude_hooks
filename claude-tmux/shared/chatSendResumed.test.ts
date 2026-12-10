import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { launchPane } from "./chatTestHelpers.ts";
import { getForegroundProcessIdOfPane, waitForIdleChatAndClearInputBox } from "./chatPane.ts";
import { sendExitToChat } from "./chatSend.ts";

// A resumed chat is a child of the user's shell: the pane stays open when the chat ends.
function launchChatInUserShell(t: TestContext): { pane: string; chatProcessId: string; shellKeysFile: string } {
    const testFolder = mkdtempSync(join(tmpdir(), "resumed-chat-"));
    const chatFile = join(testFolder, "chat.sh");
    const shellKeysFile = join(testFolder, "shellKeys.txt");
    // The ended chat leaves a prompt line with text, so the pane never looks like an empty input box.
    writeFileSync(chatFile, "printf '❯ '\nIFS= read -r line\nprintf '❯ left over text'\n");
    // After the chat ends, the shell stores each key that reaches it.
    const shellProgram = `set -m; bash '${chatFile}'; stty raw -echo; cat > '${shellKeysFile}'`;
    const { pane } = launchPane(t, `resumed-${basename(testFolder)}`, ["bash", "-c", shellProgram]);
    return { pane, chatProcessId: getForegroundProcessIdOfPane(pane), shellKeysFile };
}

function assertSwapOfAResumedChatEndsWhenTheChatProcessEnds(t: TestContext): void {
    // Step 1: start a chat inside a shell.
    const { pane, chatProcessId, shellKeysFile } = launchChatInUserShell(t);
    // Step 2: send /exit. The call returns although the pane stays open.
    sendExitToChat(pane, "test chat", 5, 5, chatProcessId);
    // Step 3: the shell got no key.
    spawnSync("sleep", ["1"]);
    assert.equal(readFileSync(shellKeysFile, "utf8"), "");
}

function assertInputBoxClearOfAnEndedChatSendsNoKey(t: TestContext): void {
    // Step 1: start a chat inside a shell, then end the chat.
    const { pane, chatProcessId, shellKeysFile } = launchChatInUserShell(t);
    spawnSync("tmux", ["send-keys", "-t", pane, "Enter"]);
    spawnSync("sleep", ["1"]);
    // Step 2: clear the input box of that chat. The call returns.
    waitForIdleChatAndClearInputBox(pane, "test chat", 5, chatProcessId);
    // Step 3: the shell got no key.
    spawnSync("sleep", ["1"]);
    assert.equal(readFileSync(shellKeysFile, "utf8"), "");
}

test("test_swap_of_a_resumed_chat_ends_when_the_chat_process_ends", assertSwapOfAResumedChatEndsWhenTheChatProcessEnds);
test("test_input_box_clear_of_an_ended_chat_sends_no_key", assertInputBoxClearOfAnEndedChatSendsNoKey);
