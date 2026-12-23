// test-helpers A fake chat in a 37x17 pane whose paste draws a screen with no input box.
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getDispatcherDirectory } from "../../shared/settings.ts";

export function readSwapLog(): string {
    const swapLogPath = `${getDispatcherDirectory()}/claude-tmux-swap.log`;
    if (!existsSync(swapLogPath))
        return "";
    return readFileSync(swapLogPath, "utf8");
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
