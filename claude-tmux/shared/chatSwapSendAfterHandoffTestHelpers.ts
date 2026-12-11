// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getSessionId, createTemporaryFolder, executeInBun, launchPane } from "./chatTestHelpers.ts";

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

export function sendHandoffCommandToFakeChat(t: TestContext, afterHandoff: string, handoffWaitSeconds: number) {
    const testFolder = createTemporaryFolder();
    const receivedFile = join(testFolder, "received.txt");
    const programFile = join(testFolder, "fakeAfterHandoffChat.cjs");
    const handoffFilePath = `${testFolder}/2026-01-01-0000-abcdefgh.json`;
    writeFileSync(programFile, getFakeAfterHandoffChatProgram());
    const { pane } = launchPane(t, afterHandoff, ["node", programFile, receivedFile, handoffFilePath, afterHandoff]);
    for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++)
        spawnSync("sleep", ["0.1"]);
    assert.equal(existsSync(receivedFile), true);
    const code = `import { sendHandoffCommandAndWaitForFile } from "./shared/chatSwap.ts"; console.log(JSON.stringify(sendHandoffCommandAndWaitForFile(${JSON.stringify(pane)}, "test chat", "/handoff-state", [${JSON.stringify(testFolder)}], ${JSON.stringify(getSessionId())}, 1, ${handoffWaitSeconds})));`;
    const send = executeInBun(code);
    return { send, pane, receivedFile, handoffFilePath };
}
