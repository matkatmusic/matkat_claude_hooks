import { existsSync, linkSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { sendTextToChat } from "./chatSend.ts";

function isChatWithMod(dispatcherDirectory: string, sessionId: string | undefined): boolean {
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

// The context-exit mod of the chat takes the inbox file and submits the text. A chat with no mod gets the text typed.
export function sendTextThroughModOrTyping(dispatcherDirectory: string, sessionId: string | undefined, pane: string, chatName: string, text: string, dialogWaitSeconds: number, takeWaitSeconds: number = 10): void {
    if (!isChatWithMod(dispatcherDirectory, sessionId)) {
        sendTextToChat(pane, chatName, text, dialogWaitSeconds);
        return;
    }
    const failureText = `the mod of "${chatName}" did not take the text`;
    const inboxFile = `${dispatcherDirectory}/mod-send/inbox/${sessionId}`;
    mkdirSync(`${dispatcherDirectory}/mod-send/inbox`, { recursive: true });
    const isEarlierTextTaken = waitForFileToBeTaken(inboxFile, takeWaitSeconds);
    if (!isEarlierTextTaken)
        throw new Error(failureText);
    // a link is atomic and never replaces the text of another sender
    const temporaryFile = `${inboxFile}.${process.pid}`;
    writeFileSync(temporaryFile, text);
    linkSync(temporaryFile, inboxFile);
    rmSync(temporaryFile);
    const isTextTaken = waitForFileToBeTaken(inboxFile, takeWaitSeconds);
    if (isTextTaken)
        return;
    rmSync(inboxFile, { force: true });
    throw new Error(failureText);
}
