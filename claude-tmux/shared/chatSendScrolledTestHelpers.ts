// test-helpers A fake chat in a 37x17 pane that draws a scrolled input box after a paste.
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getHandoffCommand, getScrolledScreenLines } from "./chatScreenScrolledTestHelpers.ts";
import { sendToFakeChat } from "./chatSendTestHelpers.ts";

// Enter clears the box. The end of a paste draws the saved screen, which has no prompt mark.
function buildFakeChatProgram(): string {
    return `
const fs = require("node:fs");
const [receivedFile] = process.argv.slice(2);
const scrolledScreen = ${JSON.stringify(getScrolledScreenLines().join("\r\n"))};
const clearScreen = "\\x1b[2J\\x1b[H";
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
let received = "";
fs.writeFileSync(receivedFile, received);
${getFakeChatDataCode()}`;
}

function getFakeChatDataCode(): string {
    return `process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  if (text === "\\r")
    process.stdout.write(clearScreen + "❯ ");
  else if (received.endsWith("\\x1b[201~"))
    process.stdout.write(clearScreen + scrolledScreen);
});
`;
}

function createSessionKiller(sessionName: string): () => void {
    return function killSession(): void {
        spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
    };
}

function launchSmallFakeChat(t: TestContext): { pane: string; receivedFile: string } {
    const folder = mkdtempSync(join(tmpdir(), "send-scrolled-"));
    const receivedFile = join(folder, "received.txt");
    const programFile = join(folder, "fakeChat.cjs");
    writeFileSync(programFile, buildFakeChatProgram());
    const sessionName = `teamSend-test-${process.pid}-scrolled`;
    const newSession = spawnSync("tmux", ["new-session", "-d", "-x", "37", "-y", "17", "-P", "-F", "#{pane_id}", "-s", sessionName, "node", programFile, receivedFile], { encoding: "utf8" });
    assert.equal(newSession.status, 0, newSession.stderr);
    t.after(createSessionKiller(sessionName));
    for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++)
        spawnSync("sleep", ["0.1"]);
    spawnSync("sleep", ["0.5"]);
    return { pane: newSession.stdout.trim(), receivedFile };
}

export function assertHandoffCommandIsSubmitted(t: TestContext): void {
    const chat = launchSmallFakeChat(t);
    const result = sendToFakeChat(chat.pane, getHandoffCommand());
    assert.equal(result.status, 0, result.stderr);
    assert.ok(readFileSync(chat.receivedFile, "utf8").endsWith("\x1b[201~\r"));
}
