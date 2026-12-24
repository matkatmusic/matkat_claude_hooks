// test-helpers
// A fake pool chat with a mod, and the close program run on it.
import type { TestContext } from "node:test";
import { spawn, spawnSync, type ChildProcess, type SpawnSyncReturns } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createTemporaryFolder, launchPane } from "../../claude-tmux/shared/chatTestHelpers.ts";

export function writeSessionRecord(sessionsFolder: string, fileName: string, record: { name: string; tmux: string; sessionId: string }): void {
    mkdirSync(sessionsFolder, { recursive: true });
    writeFileSync(`${sessionsFolder}/${fileName}`, JSON.stringify(record));
}

function getInboxFile(sessionId: string): string {
    return `${import.meta.dirname}/../../dispatcher/mod-send/inbox/${sessionId}`;
}

// the ready marker is what tells the sender that the chat has a mod
function writeReadyMarker(sessionId: string): void {
    const readyFolder = `${import.meta.dirname}/../../dispatcher/mod-send/ready`;
    mkdirSync(readyFolder, { recursive: true });
    writeFileSync(`${readyFolder}/${sessionId}`, "");
}

function stopFakeMod(sessionId: string, fakeMod: ChildProcess | undefined): void {
    fakeMod?.kill();
    const readyFile = `${import.meta.dirname}/../../dispatcher/mod-send/ready/${sessionId}`;
    const inboxFile = getInboxFile(sessionId);
    for (const filePath of [readyFile, inboxFile, `${inboxFile}.taken`])
        rmSync(filePath, { force: true });
}

// A mod that takes each text and lists it: the returned file has one line for each take.
export function launchFakeModThatCountsTakes(t: TestContext, sessionId: string, takesFile: string): string {
    const loop = 'while true; do if mv "$1" "$1.taken" 2>/dev/null; then cat "$1.taken" >> "$2"; echo >> "$2"; fi; sleep 0.1; done';
    writeReadyMarker(sessionId);
    writeFileSync(takesFile, "");
    const fakeMod = spawn("sh", ["-c", loop, "sh", getInboxFile(sessionId), takesFile]);
    t.after(stopFakeMod.bind(null, sessionId, fakeMod));
    return takesFile;
}

// takes the inbox file as the mod does, then closes the pane as /exit does
function launchFakeModThatCloses(sessionId: string, pane: string): ChildProcess {
    const loop = 'while true; do if mv "$1" "$1.taken" 2>/dev/null; then sleep 1; tmux kill-pane -t "$2"; exit; fi; sleep 0.1; done';
    return spawn("sh", ["-c", loop, "sh", getInboxFile(sessionId), pane]);
}

function executeCloseProgram(home: string, pane: string, chatName: string): SpawnSyncReturns<string> {
    const repoFolder = createTemporaryFolder();
    spawnSync("git", ["init", "-q"], { cwd: repoFolder });
    const programArguments = [`${import.meta.dirname}/closeHelperChat.ts`, "send", repoFolder, "walk1", pane, chatName, "20"];
    return spawnSync("bun", programArguments, { encoding: "utf8", env: { ...process.env, HOME: home }, timeout: 90000 });
}

export interface ModChatClose { run: SpawnSyncReturns<string>; takenText: string | undefined; isPaneOpen: boolean; exitState: string }

function readCloseResult(run: SpawnSyncReturns<string>, sessionId: string, pane: string): ModChatClose {
    const takenFile = `${getInboxFile(sessionId)}.taken`;
    const takenText = existsSync(takenFile) ? readFileSync(takenFile, "utf8") : undefined;
    const paneList = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8" });
    const paneIds = paneList.stdout.split("\n");
    const stateQuery = spawnSync("tmux", ["display-message", "-p", "-t", pane, "#{@pool_exit_state}"], { encoding: "utf8" });
    return { run, takenText, isPaneOpen: paneIds.includes(pane), exitState: stateQuery.stdout.trim() };
}

// the chat ends while its text waits: the pane closes and no mod takes the text
export function executeCloseOfChatThatEndsBeforeTheTake(t: TestContext): SpawnSyncReturns<string> {
    const home = createTemporaryFolder();
    const chatName = "close test helper 1";
    const { pane } = launchPane(t, "modGone", ["sleep", "60"]);
    const sessionId = `close-gone-test-${process.pid}-${Date.now()}`;
    writeSessionRecord(`${home}/.claude/sessions`, "1.json", { name: chatName, tmux: `any:@1.${pane}`, sessionId });
    writeReadyMarker(sessionId);
    const loop = 'while true; do if [ -e "$1" ]; then tmux kill-pane -t "$2"; exit; fi; sleep 0.1; done';
    const endingChat = spawn("sh", ["-c", loop, "sh", getInboxFile(sessionId), pane]);
    t.after(stopFakeMod.bind(null, sessionId, endingChat));
    return executeCloseProgram(home, pane, chatName);
}

export function executeCloseOfChatWithMod(t: TestContext, doesModTakeText: boolean): ModChatClose {
    const home = createTemporaryFolder();
    const chatName = "close test helper 1";
    const { pane } = launchPane(t, "modExit", ["sleep", "60"]);
    const sessionId = `close-helper-test-${process.pid}-${Date.now()}`;
    writeSessionRecord(`${home}/.claude/sessions`, "1.json", { name: chatName, tmux: `any:@1.${pane}`, sessionId });
    writeReadyMarker(sessionId);
    const fakeMod = doesModTakeText ? launchFakeModThatCloses(sessionId, pane) : undefined;
    t.after(stopFakeMod.bind(null, sessionId, fakeMod));
    const run = executeCloseProgram(home, pane, chatName);
    return readCloseResult(run, sessionId, pane);
}
