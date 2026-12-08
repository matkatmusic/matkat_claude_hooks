import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function getSessionId(): string {
    return "abcdefgh-0000";
}

// Functions that reach tmux_lib.run or tmux_lib.sleep need Bun, so each one runs in a child process.
export function executeInBun(code: string) {
    return spawnSync("bun", ["-e", code], { encoding: "utf8", env: { ...process.env, BUN_JSC_useTailCalls: "0" }, cwd: join(import.meta.dirname, "..") });
}

export function createTemporaryFolder(): string {
    return mkdtempSync(join(tmpdir(), "claude-tmux-shared-"));
}

export function launchPane(t: TestContext, caseName: string, command: string[]): { pane: string; sessionName: string } {
    const sessionName = `chatSwap-test-${process.pid}-${caseName}`;
    const newSession = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{pane_id}", "-s", sessionName, ...command], { encoding: "utf8" });
    assert.equal(newSession.status, 0, newSession.stderr);
    function stopTestSession() {
        spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
    }
    t.after(stopTestSession);
    spawnSync("sleep", ["0.5"]);
    return { pane: newSession.stdout.trim(), sessionName };
}

function getFakeChatProgramSetup(): string {
    return `
const fs = require("node:fs");
const [receivedFile, delayText, handoffFilePath] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
let received = "";
fs.writeFileSync(receivedFile, received);
`;
}

function getFakeChatProgramDataHandler(): string {
    return `process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  if (text === "\\r") {
    fs.writeFileSync(handoffFilePath, "{}");
    process.stdout.write("\\r\\x1b[2K❯ ");
    return;
  }
  if (received.endsWith("\\x1b[201~"))
    setTimeout(() => process.stdout.write("\\r\\x1b[2K❯ [Pasted text #1 +59 lines]"), Number(delayText));
});
`;
}

function getFakeChatProgram(): string {
    return getFakeChatProgramSetup() + getFakeChatProgramDataHandler();
}

export function launchFakeHandoffChat(t: TestContext, handoffFilePath: string): { pane: string; receivedFile: string } {
    // The fake chat shows pasted text in its input box at once. It writes handoffFilePath on Enter.
    const testFolder = createTemporaryFolder();
    const receivedFile = join(testFolder, "received.txt");
    const programFile = join(testFolder, "fakeChat.cjs");
    writeFileSync(programFile, getFakeChatProgram());
    const { pane } = launchPane(t, "handoff", ["node", programFile, receivedFile, "0", handoffFilePath]);
    for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++)
        spawnSync("sleep", ["0.1"]);
    assert.equal(existsSync(receivedFile), true);
    spawnSync("sleep", ["0.5"]);
    return { pane, receivedFile };
}

// export { executeInBun as runInBun, createTemporaryFolder as makeTemporaryFolder, launchPane as startPane, launchFakeHandoffChat as startFakeHandoffChat };

function getFakeTwoLineInputChatProgramSetup(): string {
    return `
const fs = require("node:fs");
const [receivedFile] = process.argv.slice(2);
process.stdin.setRawMode(true);
const inputLines = ["hello", "world"];
let received = "";
fs.writeFileSync(receivedFile, received);
`;
}

function getFakeTwoLineInputChatProgramScreenDrawing(): string {
    return `function redrawScreen() {
  const screenLines = inputLines.map((line, index) => (index === 0 ? "❯ " : "  ") + line);
  process.stdout.write("\\x1b[2J\\x1b[H" + screenLines.join("\\r\\n"));
}
redrawScreen();
`;
}

function getFakeTwoLineInputChatProgramClearLine(): string {
    return `function clearLine() {
  if (inputLines[inputLines.length - 1] !== "")
    inputLines[inputLines.length - 1] = "";
  else if (inputLines.length > 1)
    inputLines.pop();
}
`;
}

// Old handler body, disabled: if (text === "\\x15") { <clear the last line>; redrawScreen(); }
function getFakeTwoLineInputChatProgramDataHandler(): string {
    return `process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  for (const character of text) {
    if (character === "\\x15")
      clearLine();
  }
  redrawScreen();
});
`;
}

export function getFakeTwoLineInputChatProgram(): string {
    return getFakeTwoLineInputChatProgramSetup()
        + getFakeTwoLineInputChatProgramScreenDrawing()
        + getFakeTwoLineInputChatProgramClearLine()
        + getFakeTwoLineInputChatProgramDataHandler();
}

export function getFakeBusyThenIdleChatProgram(): string {
    return `
const fs = require("node:fs");
const [startedFile] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdin.resume();
process.stdout.write("\\x1b[2J\\x1b[H✻ Working… (1s)\\r\\n❯ ");
fs.writeFileSync(startedFile, "");
setTimeout(() => process.stdout.write("\\x1b[2J\\x1b[H❯ "), 3000);
`;
}
