import { existsSync, linkSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { sendTextToChat } from "./chatSend.ts";

export function isChatWithMod(dispatcherDirectory: string, sessionId: string | undefined): boolean {
    if (sessionId === undefined)
        return false;
    return existsSync(`${dispatcherDirectory}/mod-send/ready/${sessionId}`);
}

function waitForFileToBeTaken(filePath: string, waitSeconds: number): boolean {
    const pollSeconds = 0.25;
    for (let poll = 0; poll < waitSeconds / pollSeconds; poll++) {
        const isTaken = !existsSync(filePath);
        if (isTaken)
            return true;
        tmux_lib.sleep(pollSeconds);
    }
    return false;
}

// a link is atomic and never replaces the text of another sender
function writeInboxFile(inboxFile: string, text: string): void {
    const temporaryFile = `${inboxFile}.${process.pid}`;
    writeFileSync(temporaryFile, text);
    linkSync(temporaryFile, inboxFile);
    rmSync(temporaryFile);
}

// The context-exit mod of the chat takes the inbox file and submits the text. A chat with no mod gets the text typed.
export function sendTextThroughModOrTyping(dispatcherDirectory: string, sessionId: string | undefined, pane: string, chatName: string, text: string, dialogWaitSeconds: number, takeWaitSeconds: number = 10): void {
    if (!isChatWithMod(dispatcherDirectory, sessionId)) {
        sendTextToChat(pane, chatName, text, dialogWaitSeconds);
        return;
    }
    const isQueued = sendTextToModInbox(dispatcherDirectory, sessionId!, text, takeWaitSeconds);
    if (!isQueued)
        throw new Error(`the mod of "${chatName}" did not take the text`);
}

// false: the mod did not take the text, and the text is removed
export function sendTextToModInbox(dispatcherDirectory: string, sessionId: string, text: string, takeWaitSeconds: number = 10): boolean {
    const inboxFile = `${dispatcherDirectory}/mod-send/inbox/${sessionId}`;
    mkdirSync(`${dispatcherDirectory}/mod-send/inbox`, { recursive: true });
    const isEarlierTextTaken = waitForFileToBeTaken(inboxFile, takeWaitSeconds);
    if (!isEarlierTextTaken)
        return false;
    writeInboxFile(inboxFile, text);
    const isTextTaken = waitForFileToBeTaken(inboxFile, takeWaitSeconds);
    if (isTextTaken)
        return true;
    rmSync(inboxFile, { force: true });
    return false;
}
