import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function getFakeChatSetupCode(): string {
    return `
const fs = require("node:fs");
const [receivedFile, delayText, enterClearDelayText] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
let received = "";
let clearIsScheduled = false;
fs.writeFileSync(receivedFile, received);
`;
}

function getFakeChatEnterCode(): string {
    return `
function handleEnter() {
  if (enterClearDelayText !== "0") {
    if (clearIsScheduled)
      return;
    clearIsScheduled = true;
    setTimeout(() => process.stdout.write("\\r\\x1b[2K❯ "), Number(enterClearDelayText));
    return;
  }
  process.stdout.write("\\r\\x1b[2K❯ ");
}
`;
}

function getFakeChatPasteCode(): string {
    return `
function handlePaste() {
  if (received.endsWith("\\x1b[201~")) {
    if (delayText !== "never")
      setTimeout(() => process.stdout.write("\\r\\x1b[2K❯ [Pasted text #1 +59 lines]"), Number(delayText));
  }
}
`;
}

function getFakeChatDataCode(): string {
    return `
process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  if (text === "\\r") {
    handleEnter();
    return;
  }
  handlePaste();
});
`;
}

function getFakeChatProgram(): string {
    return [getFakeChatSetupCode(), getFakeChatEnterCode(), getFakeChatPasteCode(), getFakeChatDataCode()].join("\n");
}

function waitForFileToExist(filePath: string): void {
    for (let waited = 0; waited < 50 && !existsSync(filePath); waited++) {
        spawnSync("sleep", ["0.1"]);
    }
    assert.equal(existsSync(filePath), true);
}

function createSessionKiller(sessionName: string): () => void {
    return function killSession(): void {
        spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
    };
}

function launchFakeChat(t: TestContext, delayText: string, enterClearDelayText: string = "0"): { pane: string; receivedFile: string } {
    // The fake chat shows a pasted text marker after delayText milliseconds.
    // It clears the line enterClearDelayText milliseconds after the first Enter.
    const sessionName = `teamSend-test-${process.pid}-${delayText}-${enterClearDelayText}`;
    const testFolder = mkdtempSync(join(tmpdir(), "team-send-"));
    const receivedFile = join(testFolder, "received.txt");
    const programFile = join(testFolder, "fakeChat.cjs");
    writeFileSync(programFile, getFakeChatProgram());
    const newSession = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{pane_id}", "-s", sessionName, "node", programFile, receivedFile, delayText, enterClearDelayText],{ encoding: "utf8" });
    assert.equal(newSession.status, 0);
    t.after(createSessionKiller(sessionName));
    waitForFileToExist(receivedFile);
    spawnSync("sleep", ["0.5"]);
    return { pane: newSession.stdout.trim(), receivedFile };
}

function sendToFakeChat(pane: string, text: string) {
    const sendCode = `import { sendTextToChat } from "./shared/chatSend.ts"; sendTextToChat(${JSON.stringify(pane)}, "test chat", ${JSON.stringify(text)}, 1);`;
    return spawnSync("bun", ["-e", sendCode], { encoding: "utf8", env: { ...process.env, BUN_JSC_useTailCalls: "0" }, cwd: join(import.meta.dirname, "..") });
}

function test_assertLongDashTextIsPastedWholeAndEnterFollows(t: TestContext): void {
    // Scenario: a long text reaches the pane whole as one bracketed paste. Then Enter follows.
    // Step 1: start a fake chat that shows the text in its input line at once.
    const { pane, receivedFile } = launchFakeChat(t, "0");
    // Step 2: send a text of 6,000 characters in 60 lines. The first line starts with "- ".
    const lines = ["- MARKER-START-7Q"];
    for (let lineNumber = 1; lineNumber < 60; lineNumber++) {
        lines.push(`line ${lineNumber} ${"x".repeat(90)}`);
    }
    const text = lines.join("\n");
    const send = sendToFakeChat(pane, text);
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the pane gets the whole text between two paste marks, then one Enter.
    // tmux turns each new line into a carriage return.
    assert.equal(readFileSync(receivedFile, "utf8"), `\x1b[200~${text.replaceAll("\n", "\r")}\x1b[201~\r`);
}

function test_assertEnterIsPressedWhenTextShowsInInputBoxLate(t: TestContext): void {
    // Scenario: the input box shows the text 1.5 seconds after the paste.
    // The old code returned after 0.5 seconds without Enter.
    // Step 1: start a fake chat that shows the text after 1500 milliseconds.
    const { pane, receivedFile } = launchFakeChat(t, "1500");
    // Step 2: send a short text. It must succeed.
    const send = sendToFakeChat(pane, "late text");
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the pane got the paste and then one Enter.
    assert.equal(readFileSync(receivedFile, "utf8"), "\x1b[200~late text\x1b[201~\r");
}

function test_assertSendWaitsForChatThatTakesMessageLate(t: TestContext): void {
    // Scenario: the chat keeps the text in its input box 15 seconds after the first Enter.
    // Prompt hooks run first. The old code gave up after about 7.5 seconds.
    // Step 1: start a fake chat that shows the text at once and ignores more Enter presses.
    // It clears the box 15000 milliseconds after the first Enter.
    const { pane } = launchFakeChat(t, "0", "15000");
    // Step 2: send a short text and measure how long the call takes. It must succeed.
    const startedAt = Date.now();
    const send = sendToFakeChat(pane, "slow text");
    const elapsedSeconds = (Date.now() - startedAt) / 1000;
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the call waited at least 12 seconds, so the wait really happened.
    assert.ok(elapsedSeconds >= 12, `the call took only ${elapsedSeconds} seconds`);
}

function test_assertSendWaits30SecondsForTextInInputBox(t: TestContext): void {
    // Scenario: a busy chat shows the pasted text only 30 seconds after the paste.
    // That is 120 polls of 0.25 seconds. The old code gave up after 5 seconds.
    // Step 1: start a fake chat that shows the text after 30000 milliseconds.
    const { pane, receivedFile } = launchFakeChat(t, "30000");
    // Step 2: send a short text. It must succeed.
    const send = sendToFakeChat(pane, "busy text");
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the pane got the paste and then one Enter.
    assert.equal(readFileSync(receivedFile, "utf8"), "\x1b[200~busy text\x1b[201~\r");
}

function test_assertSendThrowsWhenTextNeverShowsInInputBox(t: TestContext): void {
    // Scenario: the input box never shows the text.  Step 1: start a fake chat that never shows the text.
    const { pane, receivedFile } = launchFakeChat(t, "never");
    // Step 2: send a short text. Check the error message and that no Enter was pressed.
    const send = sendToFakeChat(pane, "never shown");
    assert.notEqual(send.status, 0);
    assert.match(send.stderr, /the text did not appear in the input box of "test chat"/);
    assert.equal(readFileSync(receivedFile, "utf8"), "\x1b[200~never shown\x1b[201~");
}

test("test_sendTextToChat_pastes_a_long_text_that_starts_with_a_dash_as_one_bracketed_paste_and_presses_enter", test_assertLongDashTextIsPastedWholeAndEnterFollows);
test("test_sendTextToChat_presses_enter_when_the_text_shows_in_the_input_box_late", test_assertEnterIsPressedWhenTextShowsInInputBoxLate);
test("test_sendTextToChat_waits_for_a_chat_that_takes_the_message_late", test_assertSendWaitsForChatThatTakesMessageLate);
test("test_sendTextToChat_waits_30_seconds_for_the_text_to_show_in_the_input_box", test_assertSendWaits30SecondsForTextInInputBox);
test("test_sendTextToChat_throws_when_the_text_never_shows_in_the_input_box", test_assertSendThrowsWhenTextNeverShowsInInputBox);
