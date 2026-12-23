// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createTemporaryFolder, executeInBun, launchFakeHandoffChat } from "./chatTestHelpers.ts";

// takes each inbox file and appends its text to the .taken file, one line for each take
const TAKE_LOOP = 'while true; do if mv "$1" "$1.now" 2>/dev/null; then cat "$1.now" >> "$1.taken"; echo >> "$1.taken"; fi; sleep 0.1; done';

function launchBed(t: TestContext) {
    const dispatcherDirectory = createTemporaryFolder();
    const chat = launchFakeHandoffChat(t, `${dispatcherDirectory}/2026-01-01-0000-abcdefgh.json`);
    return { dispatcherDirectory, inboxFile: `${dispatcherDirectory}/mod-send/inbox/sess-9`, ...chat };
}

function writeModReadyFile(dispatcherDirectory: string, sessionId: string): void {
    mkdirSync(`${dispatcherDirectory}/mod-send/ready`, { recursive: true });
    writeFileSync(`${dispatcherDirectory}/mod-send/ready/${sessionId}`, "");
}

function launchFakeMod(t: TestContext, inboxFile: string, startDelaySeconds: number = 0): void {
    const fakeMod = spawn("sh", ["-c", `sleep ${startDelaySeconds}; ${TAKE_LOOP}`, "sh", inboxFile]);
    t.after(() => fakeMod.kill());
}

function executeSend(dispatcherDirectory: string, pane: string, text: string = "/handoff-state now") {
    const callArguments = [dispatcherDirectory, "sess-9", pane, "test chat", text, 1, 2].map((value) => JSON.stringify(value)).join(", ");
    return executeInBun(`import { sendTextThroughModOrTyping } from "./shared/chatModSend.ts"; sendTextThroughModOrTyping(${callArguments});`);
}

export function assert_chat_without_mod_gets_the_typed_text(t: TestContext): void {
    const bed = launchBed(t);
    const send = executeSend(bed.dispatcherDirectory, bed.pane);
    assert.equal(send.status, 0, send.stderr);
    assert.ok(readFileSync(bed.receivedFile, "utf8").includes("/handoff-state now"));
    assert.equal(existsSync(bed.inboxFile), false);
}

export function assert_mod_gets_the_text_and_chat_gets_no_keys(t: TestContext): void {
    const bed = launchBed(t);
    writeModReadyFile(bed.dispatcherDirectory, "sess-9");
    launchFakeMod(t, bed.inboxFile);
    const send = executeSend(bed.dispatcherDirectory, bed.pane);
    assert.equal(send.status, 0, send.stderr);
    assert.equal(readFileSync(`${bed.inboxFile}.taken`, "utf8"), "/handoff-state now\n");
    assert.equal(readFileSync(bed.receivedFile, "utf8").includes("/handoff-state"), false);
}

export function assert_text_that_is_not_taken_yet_is_kept(t: TestContext): void {
    // another swap left a text in the inbox, and the mod takes it late
    const bed = launchBed(t);
    writeModReadyFile(bed.dispatcherDirectory, "sess-9");
    mkdirSync(`${bed.dispatcherDirectory}/mod-send/inbox`, { recursive: true });
    writeFileSync(bed.inboxFile, "first notice");
    launchFakeMod(t, bed.inboxFile, 1);
    const send = executeSend(bed.dispatcherDirectory, bed.pane, "second notice");
    assert.equal(send.status, 0, send.stderr);
    assert.equal(readFileSync(`${bed.inboxFile}.taken`, "utf8"), "first notice\nsecond notice\n");
}

export function assert_text_that_the_mod_does_not_take_fails_and_is_removed(t: TestContext): void {
    // this is also a chat that closed before the take
    const bed = launchBed(t);
    writeModReadyFile(bed.dispatcherDirectory, "sess-9");
    const send = executeSend(bed.dispatcherDirectory, bed.pane);
    assert.notEqual(send.status, 0);
    assert.match(send.stderr, /the mod of "test chat" did not take the text/);
    assert.equal(existsSync(bed.inboxFile), false);
    assert.equal(readFileSync(bed.receivedFile, "utf8").includes("/handoff-state"), false);
}

// the two notice senders use the dispatcher folder of this repository, so the session id is unique
function launchNoticeBed(t: TestContext) {
    const sessionId = `mod-send-test-${process.pid}-${Date.now()}`;
    const dispatcherDirectory = `${import.meta.dirname}/../../dispatcher`;
    writeModReadyFile(dispatcherDirectory, sessionId);
    const inboxFile = `${dispatcherDirectory}/mod-send/inbox/${sessionId}`;
    launchFakeMod(t, inboxFile);
    t.after(() => {
        for (const filePath of [`${dispatcherDirectory}/mod-send/ready/${sessionId}`, inboxFile, `${inboxFile}.now`, `${inboxFile}.taken`])
            rmSync(filePath, { force: true });
    });
    const chat = launchFakeHandoffChat(t, `${createTemporaryFolder()}/2026-01-01-0000-abcdefgh.json`);
    return { sessionId, inboxFile, ...chat };
}

export function assert_leaving_notice_goes_to_the_mod(t: TestContext): void {
    const bed = launchNoticeBed(t);
    const request = {
        values: { CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_LEAVING_NOTICE: "leaving for {newHandle}" },
        newChat: { chatName: "team helper 2" },
        oldChat: { pane: bed.pane, sessionId: bed.sessionId },
        oldChatName: "team helper 1",
        dialogWaitSeconds: 1,
    };
    const send = executeInBun(`import { sendLeavingNotice } from "./teamSession/swapChatSteps.ts"; sendLeavingNotice(${JSON.stringify(request)});`);
    assert.equal(send.status, 0, send.stderr);
    assert.match(readFileSync(`${bed.inboxFile}.taken`, "utf8"), /^leaving for /);
    assert.equal(readFileSync(bed.receivedFile, "utf8").includes("leaving for"), false);
}

export function assert_replaced_notice_goes_to_the_mod_of_the_team_leader(t: TestContext): void {
    const bed = launchNoticeBed(t);
    const stateDirectory = createTemporaryFolder();
    mkdirSync(`${stateDirectory}/claude-tmux-team`);
    const oldChat = { job: "helper", chatNumber: 1, chatName: "team helper 1", pane: "%999", model: "haiku", status: "leaving", sessionId: "old" };
    const newChat = { ...oldChat, chatNumber: 2, chatName: "team helper 2", status: "active", sessionId: "new" };
    const leaderChat = { job: "director", chatNumber: 1, chatName: "team director 1", pane: bed.pane, model: "haiku", status: "active", sessionId: bed.sessionId, isTeamLeader: true };
    const team = { teamName: "team", workDirectory: stateDirectory, chats: [oldChat, newChat, leaderChat] };
    const values = {
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_REPLACED_NOTICE: "{oldHandle} is now {newHandle}",
        CLAUDE_HOOKS_SESSION_STATE_DIR: stateDirectory,
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB: "director",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_READ_FIND_JOB: "read-find",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS: "1",
    };
    const callArguments = [team, oldChat, "helper", values].map((value) => JSON.stringify(value)).join(", ");
    const send = executeInBun(`import { sendReplacedNoticesToChats } from "./teamSession/closeChat.ts"; sendReplacedNoticesToChats(${callArguments});`);
    assert.equal(send.status, 0, send.stderr);
    assert.match(readFileSync(`${bed.inboxFile}.taken`, "utf8"), / is now /);
    assert.equal(readFileSync(bed.receivedFile, "utf8").includes(" is now "), false);
}
