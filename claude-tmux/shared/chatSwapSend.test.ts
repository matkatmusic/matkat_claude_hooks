import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { getSessionId,createTemporaryFolder, executeInBun, launchFakeHandoffChat } from "./chatTestHelpers.ts";

function test_sendHandoffCommandAndWaitForFile_returns_the_file_that_the_chat_writes_after_the_command(t: TestContext): void {
    // Scenario: the chat writes a handoff file after the command.  Step 1: start a fake chat.
    const idleFolder = createTemporaryFolder();
    const handoffFilePath = `${idleFolder}/2026-01-01-0000-abcdefgh.json`;
    const { pane, receivedFile } = launchFakeHandoffChat(t, handoffFilePath);
    // Step 2: send the handoff command in a child process.
    const code = `import { sendHandoffCommandAndWaitForFile } from "./shared/chatSwap.ts"; console.log(JSON.stringify(sendHandoffCommandAndWaitForFile(${JSON.stringify(pane)}, "test chat", "/handoff-state", [${JSON.stringify(idleFolder)}], ${JSON.stringify(getSessionId())}, 1, 30)));`;
    const send = executeInBun(code);
    // Step 3: the call succeeds and the result is the path that the chat wrote.
    assert.equal(send.status, 0, send.stderr);
    assert.equal(JSON.parse(send.stdout.trim()), handoffFilePath);
    // Step 4: the chat received the command.
    assert.ok(readFileSync(receivedFile, "utf8").includes("/handoff-state"));
}

test("test_sendHandoffCommandAndWaitForFile_returns_the_file_that_the_chat_writes_after_the_command", test_sendHandoffCommandAndWaitForFile_returns_the_file_that_the_chat_writes_after_the_command);
