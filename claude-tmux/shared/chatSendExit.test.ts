import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { launchPane } from "./chatTestHelpers.ts";

function getFakeExitChatArgumentsCode(): string {
    return `
const fs = require("node:fs");
const [receivedFile, resultFile, helperDoneText, ignoresExit] = process.argv.slice(2);
const startedAt = Date.now();
`;
}

function getFakeExitChatDialogScreenCode(): string {
    return `const dialogScreen = "\\x1b[2J\\x1b[H" + [
  "Background work is running",
  "The following will stop when you exit:",
  "",
  "subagent · Apply blocked handoff steps",
  "",
  "❯ 1. Exit and stop tasks",
  "2. Move to background and exit",
  "3. Stay",
  "",
  "Enter to confirm · Esc to cancel",
].join("\\r\\n");`;
}

function getFakeExitChatStateCode(): string {
    return `
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
let received = "";
let pendingInput = "";
let inDialog = false;
fs.writeFileSync(receivedFile, received);
`;
}

function getFakeExitChatHelperCode(): string {
    return `
function helperIsRunning() {
  if (helperDoneText === "never")
    return true;
  return Date.now() - startedAt < Number(helperDoneText);
}
`;
}

function getFakeExitChatDialogInputCode(): string {
    return `function handleDialogText(text) {
  if (text === "\\x1b") {
    inDialog = false;
    process.stdout.write("\\x1b[2J\\x1b[H❯ ");
    return;
  }
  if (text === "\\r") {
    fs.writeFileSync(resultFile, "exited-with-stop");
    process.exit(0);
  }
}`;
}

function getFakeExitChatExitCommandCode(): string {
    return `function handleExitCommand() {
  if (ignoresExit === "yes") {
    process.stdout.write("\\r\\x1b[2K❯ ");
    return;
  }
  if (helperIsRunning()) {
    inDialog = true;
    process.stdout.write(dialogScreen);
    return;
  }
  fs.writeFileSync(resultFile, "exited-clean");
  process.exit(0);
}`;
}

function getFakeExitChatEnterCode(): string {
    return `
function handleEnterText() {
  const exitWasPasted = pendingInput.endsWith("\\x1b[200~/exit\\x1b[201~");
  pendingInput = "";
  if (exitWasPasted)
    handleExitCommand();
}
`;
}

function getFakeExitChatInputTextCode(): string {
    return `function handleInputText(text) {
  if (inDialog) {
    handleDialogText(text);
    return;
  }
  if (text !== "\\r") {
    pendingInput += text;
    return;
  }
  handleEnterText();
}`;
}

function getFakeExitChatDataCode(): string {
    return `
process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  handleInputText(text);
});
`;
}

function getFakeExitChatProgram(): string {
    return [
        getFakeExitChatArgumentsCode(),
        getFakeExitChatDialogScreenCode(),
        getFakeExitChatStateCode(),
        getFakeExitChatHelperCode(),
        getFakeExitChatDialogInputCode(),
        getFakeExitChatExitCommandCode(),
        getFakeExitChatEnterCode(),
        getFakeExitChatInputTextCode(),
        getFakeExitChatDataCode(),
    ].join("\n");
}

function launchFakeExitChat(t: TestContext, helperDoneText: string, ignoresExit: string = "no"): { pane: string; receivedFile: string; resultFile: string } {
    // The helper ends after helperDoneText milliseconds. "never" never ends. "0" means no helper. ignoresExit "yes" ignores /exit.
    const testFolder = mkdtempSync(join(tmpdir(), "team-send-exit-"));
    const receivedFile = join(testFolder, "received.txt");
    const resultFile = join(testFolder, "result.txt");
    const programFile = join(testFolder, "fakeExitChat.cjs");
    writeFileSync(programFile, getFakeExitChatProgram());
    const { pane } = launchPane(t, `exit-${basename(testFolder)}`, ["node", programFile, receivedFile, resultFile, helperDoneText, ignoresExit]);
    for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++) {
        spawnSync("sleep", ["0.1"]);
    }
    assert.equal(existsSync(receivedFile), true);
    spawnSync("sleep", ["0.5"]);
    return { pane, receivedFile, resultFile };
}

function sendExitToFakeChat(pane: string, helperWaitSeconds: number, closeWaitSeconds: number) {
    const sendCode = `import { sendExitToChat } from "./shared/chatSend.ts"; sendExitToChat(${JSON.stringify(pane)}, "test chat", ${helperWaitSeconds}, ${closeWaitSeconds});`;
    return spawnSync("bun", ["-e", sendCode], { encoding: "utf8", env: { ...process.env, BUN_JSC_useTailCalls: "0" }, cwd: join(import.meta.dirname, "..") });
}

function test_sendExitToChat_closes_a_chat_with_no_background_work(t: TestContext): void {
    // Scenario: a chat with no helper closes.  Step 1: start a fake chat with no helper.
    const { pane, resultFile } = launchFakeExitChat(t, "0");
    // Step 2: close it with helper wait 5 seconds and close wait 20 seconds. It must succeed.
    const send = sendExitToFakeChat(pane, 5, 20);
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the fake chat exited with no stop dialog.
    assert.equal(readFileSync(resultFile, "utf8"), "exited-clean");
}

function test_sendExitToChat_waits_for_background_work_to_finish(t: TestContext): void {
    // Scenario: the function waits for a helper that ends after 5 seconds.  Step 1: start that fake chat.
    const { pane, resultFile } = launchFakeExitChat(t, "5000");
    // Step 2: close it with helper wait 60 seconds and close wait 20 seconds. It must succeed.
    const send = sendExitToFakeChat(pane, 60, 20);
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the fake chat exited clean, so nobody chose "Exit and stop tasks".
    assert.equal(readFileSync(resultFile, "utf8"), "exited-clean");
}

function test_sendExitToChat_stops_tasks_after_the_helper_wait_limit(t: TestContext): void {
    // Scenario: a helper never ends. The function stops it after the wait.  Step 1: start that chat.
    const { pane, resultFile } = launchFakeExitChat(t, "never");
    // Step 2: close it with helper wait 3 seconds and close wait 20 seconds. It must succeed.
    const send = sendExitToFakeChat(pane, 3, 20);
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the fake chat exited through the stop choice.
    assert.equal(readFileSync(resultFile, "utf8"), "exited-with-stop");
}

function test_sendExitToChat_throws_when_the_chat_never_closes(t: TestContext): void {
    // Scenario: the chat ignores /exit.  Step 1: start a fake chat that ignores /exit.
    const { pane } = launchFakeExitChat(t, "0", "yes");
    // Step 2: close it with helper wait 2 seconds and close wait 4 seconds. It must fail.
    const send = sendExitToFakeChat(pane, 2, 4);
    assert.notEqual(send.status, 0);
}

test("test_sendExitToChat_closes_a_chat_with_no_background_work", test_sendExitToChat_closes_a_chat_with_no_background_work);
test("test_sendExitToChat_waits_for_background_work_to_finish", test_sendExitToChat_waits_for_background_work_to_finish);
test("test_sendExitToChat_stops_tasks_after_the_helper_wait_limit", test_sendExitToChat_stops_tasks_after_the_helper_wait_limit);
test("test_sendExitToChat_throws_when_the_chat_never_closes", test_sendExitToChat_throws_when_the_chat_never_closes);
