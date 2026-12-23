// test-helpers A fake chat in a 37x17 pane whose paste draws a screen with no input box.
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function removeTestSwapLog(): void {
    delete process.env.CLAUDE_HOOKS_SWAP_LOG_PATH;
}

// The fake send runs in a child process, which reads this variable.
export function setTestSwapLog(context: TestContext): string {
    const testLogPath = join(mkdtempSync(join(tmpdir(), "swap-log-")), "claude-tmux-swap.log");
    process.env.CLAUDE_HOOKS_SWAP_LOG_PATH = testLogPath;
    context.after(removeTestSwapLog);
    return testLogPath;
}

function buildFakeChatProgram(): string {
    return `
const fs = require("node:fs");
const [receivedFile] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
fs.writeFileSync(receivedFile, "");
process.stdin.on("data", () => process.stdout.write("\\x1b[2J\\x1b[Hscreen-with-no-box"));
`;
}

function createSessionKiller(sessionName: string): () => void {
    return function killSession(): void {
        spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
    };
}

export function launchBoxlessChat(context: TestContext): string {
    const folder = mkdtempSync(join(tmpdir(), "send-log-"));
    const receivedFile = join(folder, "received.txt");
    const programFile = join(folder, "fakeChat.cjs");
    writeFileSync(programFile, buildFakeChatProgram());
    const sessionName = `teamSend-test-${process.pid}-log`;
    const session = spawnSync("tmux", ["new-session", "-d", "-x", "37", "-y", "17", "-P", "-F", "#{pane_id}", "-s", sessionName, "node", programFile, receivedFile], { encoding: "utf8" });
    assert.equal(session.status, 0, session.stderr);
    context.after(createSessionKiller(sessionName));
    for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++)
        spawnSync("sleep", ["0.1"]);
    spawnSync("sleep", ["0.5"]);
    return session.stdout.trim();
}
