// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { closeSessionsOfDeadTestRuns } from "./staleTestSessions.ts";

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

export function launchFakeChat(t: TestContext, delayText: string, enterClearDelayText: string = "0"): { pane: string; receivedFile: string } {
    // Pasted marker appears after delayText milliseconds. Line clears enterClearDelayText milliseconds after the first Enter.
    closeSessionsOfDeadTestRuns("teamSend-test");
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

export function sendToFakeChat(pane: string, text: string) {
    const sendCode = `import { sendTextToChat } from "./shared/chatSend.ts"; sendTextToChat(${JSON.stringify(pane)}, "test chat", ${JSON.stringify(text)}, 1);`;
    return spawnSync("bun", ["-e", sendCode], { encoding: "utf8", env: { ...process.env, BUN_JSC_useTailCalls: "0" }, cwd: join(import.meta.dirname, "..") });
}
