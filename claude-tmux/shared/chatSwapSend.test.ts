import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SESSION_ID, createTemporaryFolder, executeInBun, launchFakeHandoffChat, launchPane } from "./chatTestHelpers.ts";

function test_sendHandoffCommandAndWaitForFile_returns_the_file_that_the_chat_writes_after_the_command(t: TestContext): void {
    // Scenario: the chat writes a handoff file after the command.  Step 1: start a fake chat.
    const idleFolder = createTemporaryFolder();
    const handoffFilePath = `${idleFolder}/2026-01-01-0000-abcdefgh.json`;
    const { pane, receivedFile } = launchFakeHandoffChat(t, handoffFilePath);
    // Step 2: send the handoff command in a child process.
    const code = `import { sendHandoffCommandAndWaitForFile } from "./shared/chatSwap.ts"; console.log(JSON.stringify(sendHandoffCommandAndWaitForFile(${JSON.stringify(pane)}, "test chat", "/handoff-state", [${JSON.stringify(idleFolder)}], ${JSON.stringify(SESSION_ID)}, 1, 30)));`;
    const send = executeInBun(code);
    // Step 3: the call succeeds and the result is the path that the chat wrote.
    assert.equal(send.status, 0, send.stderr);
    assert.equal(JSON.parse(send.stdout.trim()), handoffFilePath);
    // Step 4: the chat received the command.
    assert.ok(readFileSync(receivedFile, "utf8").includes("/handoff-state"));
}

function getFakeAfterHandoffChatSetupCode(): string {
    return `
const fs = require("node:fs");
const [receivedFile, handoffFilePath, afterHandoff] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
const busyFooter = "  auto mode on · esc to interrupt";
const idleFooter = "  auto mode on";
let received = "";
let isHandoffSent = false;
fs.writeFileSync(receivedFile, received);
`;
}

function getFakeAfterHandoffChatBusyCode(): string {
    return `
function redrawScreen(boxText, footer) {
  process.stdout.write("\\x1b[2J\\x1b[H❯ " + boxText + "\\r\\n──────────\\r\\n" + footer);
}
function startBusyThenIdle() {
  redrawScreen("", busyFooter);
  setTimeout(() => {
    fs.writeFileSync(receivedFile + ".finished", "");
    redrawScreen("", idleFooter);
  }, 12000);
}
`;
}

function getFakeAfterHandoffChatEnterCode(): string {
    return `function handleHandoffEnter() {
  isHandoffSent = true;
  fs.writeFileSync(handoffFilePath, "{}");
  if (afterHandoff === "idle")
    redrawScreen("", idleFooter);
  if (afterHandoff === "unsentText")
    redrawScreen("unsent words", idleFooter);
  if (afterHandoff === "busyForever")
    redrawScreen("", busyFooter);
  if (afterHandoff === "busyThenIdle")
    startBusyThenIdle();
}`;
}

function getFakeAfterHandoffChatInputTextCode(): string {
    return `function handleInputText(text) {
  if (isHandoffSent) {
    if (text.includes("\\x15"))
      redrawScreen("", idleFooter);
    return;
  }
  if (text === "\\r") {
    handleHandoffEnter();
    return;
  }
  if (received.endsWith("\\x1b[201~"))
    process.stdout.write("\\r\\x1b[2K❯ [Pasted text #1 +59 lines]");
}`;
}

function getFakeAfterHandoffChatDataCode(): string {
    return `
process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  handleInputText(text);
});
`;
}

function getFakeAfterHandoffChatProgram(): string {
    return [
        getFakeAfterHandoffChatSetupCode(),
        getFakeAfterHandoffChatBusyCode(),
        getFakeAfterHandoffChatEnterCode(),
        getFakeAfterHandoffChatInputTextCode(),
        getFakeAfterHandoffChatDataCode(),
    ].join("\n");
}

function sendHandoffCommandToFakeChat(t: TestContext, afterHandoff: string, handoffWaitSeconds: number) {
    const testFolder = createTemporaryFolder();
    const receivedFile = join(testFolder, "received.txt");
    const programFile = join(testFolder, "fakeAfterHandoffChat.cjs");
    const handoffFilePath = `${testFolder}/2026-01-01-0000-abcdefgh.json`;
    writeFileSync(programFile, getFakeAfterHandoffChatProgram());
    const { pane } = launchPane(t, afterHandoff, ["node", programFile, receivedFile, handoffFilePath, afterHandoff]);
    for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++)
        spawnSync("sleep", ["0.1"]);
    assert.equal(existsSync(receivedFile), true);
    const code = `import { sendHandoffCommandAndWaitForFile } from "./shared/chatSwap.ts"; console.log(JSON.stringify(sendHandoffCommandAndWaitForFile(${JSON.stringify(pane)}, "test chat", "/handoff-state", [${JSON.stringify(testFolder)}], ${JSON.stringify(SESSION_ID)}, 1, ${handoffWaitSeconds})));`;
    const send = executeInBun(code);
    return { send, pane, receivedFile, handoffFilePath };
}

function test_sendHandoffCommandAndWaitForFile_does_not_return_while_the_chat_is_busy(t: TestContext): void {
    // Scenario: the chat writes the file and stays busy 12 seconds.  Step 1: send the command to that chat.
    const { send, receivedFile } = sendHandoffCommandToFakeChat(t, "busyThenIdle", 60);
    // Step 2: the call succeeds, and the chat finished its work before the call returned.
    assert.equal(send.status, 0, send.stderr);
    assert.equal(existsSync(`${receivedFile}.finished`), true);
}

function test_sendHandoffCommandAndWaitForFile_erases_unsent_text_and_returns(t: TestContext): void {
    // Scenario: unsent text is in the box when the file appears.  Step 1: send the command to that chat.
    const { send, pane, handoffFilePath } = sendHandoffCommandToFakeChat(t, "unsentText", 30);
    // Step 2: the call returns the path.
    assert.equal(send.status, 0, send.stderr);
    assert.equal(JSON.parse(send.stdout.trim()), handoffFilePath);
    // Step 3: the screen of the chat no longer shows the unsent text.
    const screen = spawnSync("tmux", ["capture-pane", "-p", "-t", pane], { encoding: "utf8" }).stdout;
    assert.equal(screen.includes("unsent words"), false);
}

function test_sendHandoffCommandAndWaitForFile_throws_when_the_chat_stays_busy(t: TestContext): void {
    // Scenario: the chat writes the file and never gets idle.  Step 1: send the command, wait 3 seconds.
    const { send } = sendHandoffCommandToFakeChat(t, "busyForever", 3);
    // Step 2: the call fails with the is not idle error.
    assert.notEqual(send.status, 0);
    assert.match(send.stderr, /is not idle/);
}

function test_sendHandoffCommandAndWaitForFile_sends_no_extra_keys_to_an_idle_chat(t: TestContext): void {
    // Scenario: an idle chat has an empty box when the file appears.  Step 1: send the command.
    const { send, receivedFile } = sendHandoffCommandToFakeChat(t, "idle", 30);
    // Step 2: the call succeeds, and the chat got no Ctrl-E and no Ctrl-U.
    assert.equal(send.status, 0, send.stderr);
    const received = readFileSync(receivedFile, "utf8");
    assert.equal(received.includes("\x05"), false);
    assert.equal(received.includes("\x15"), false);
}

test("test_sendHandoffCommandAndWaitForFile_returns_the_file_that_the_chat_writes_after_the_command", test_sendHandoffCommandAndWaitForFile_returns_the_file_that_the_chat_writes_after_the_command);
test("test_sendHandoffCommandAndWaitForFile_does_not_return_while_the_chat_is_busy", test_sendHandoffCommandAndWaitForFile_does_not_return_while_the_chat_is_busy);
test("test_sendHandoffCommandAndWaitForFile_erases_unsent_text_and_returns", test_sendHandoffCommandAndWaitForFile_erases_unsent_text_and_returns);
test("test_sendHandoffCommandAndWaitForFile_throws_when_the_chat_stays_busy", test_sendHandoffCommandAndWaitForFile_throws_when_the_chat_stays_busy);
test("test_sendHandoffCommandAndWaitForFile_sends_no_extra_keys_to_an_idle_chat", test_sendHandoffCommandAndWaitForFile_sends_no_extra_keys_to_an_idle_chat);
