#!/usr/bin/env bun
// Usage: bun closeHelperChat.ts <send|sendFailed> <repoFolder> <walkName> <pane> <chatName> [waitSeconds]
// The pool runs this in the background. It types /exit: the idle-state hook writes the handoff file, then the chat ends.
import { listPaneLines, waitForIdleChatAndClearInputBox } from "../../claude-tmux/shared/chatPane.ts";
import { isBackgroundWorkDialogOpen, isMessageInInputBox } from "../../claude-tmux/shared/chatScreen.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { appendPastedTextToWalkerLog, PasteKind } from "../walkerLog.ts";
import { ExitState, listHelperPanes, setExitState, type HelperPane } from "./helperPanes.ts";

function listExitingPanes(chatName: string): HelperPane[] {
    const sessionName = chatName.replace(/ helper \d+$/, "");
    const exitingPanes: HelperPane[] = [];
    for (const helperPane of listHelperPanes(sessionName)) {
        if (helperPane.exitState === ExitState.Sent)
            exitingPanes.push(helperPane);
    }
    return exitingPanes;
}

// tmux_paneExists answers true for a missing pane, so list the panes instead
function isPaneGone(pane: string): boolean {
    return !listPaneLines("#{pane_id}").includes(pane);
}

// a chat can close at once on /exit, so each look at its screen comes after a look for its pane
function sendExitText(pane: string, chatName: string): void {
    addExitText(pane);
    if (!isExitInInputBox(pane))
        throw new Error(`/exit did not appear in the input box of "${chatName}"`);
    for (let enterPress = 0; enterPress < 6; enterPress++) {
        tmux_lib.tmux_sendEnter(pane);
        tmux_lib.sleep(2);
        if (isPaneGone(pane))
            return;
        if (!isExitInInputBox(pane))
            return;
    }
    throw new Error(`/exit was not submitted to "${chatName}"`);
}

function addExitText(pane: string): void {
    const bufferName = `claude-tmux-${process.pid}`;
    tmux_lib.run(["tmux", "set-buffer", "-b", bufferName, "--", "/exit"], { capture_output: true, text: true, check: true });
    tmux_lib.run(["tmux", "paste-buffer", "-p", "-d", "-b", bufferName, "-t", pane], { capture_output: true, text: true, check: true });
    tmux_lib.sleep(1);
}

function isExitInInputBox(pane: string): boolean {
    return isMessageInInputBox(tmux_lib.tmux_capturePane(pane), "/exit");
}

function isPaneClosedInTime(pane: string, waitSeconds: number): boolean {
    for (let waitedSeconds = 0; waitedSeconds < waitSeconds; waitedSeconds++) {
        if (isPaneGone(pane))
            return true;
        const isDialogOpen = isBackgroundWorkDialogOpen(tmux_lib.tmux_capturePane(pane));
        if (isDialogOpen)
            tmux_lib.tmux_sendEnter(pane);
        tmux_lib.sleep(1);
    }
    return false;
}

function sendExit(repoFolder: string, walkName: string, pane: string, chatName: string, waitSeconds: number): void {
    // a try that failed can leave its text in the input box
    waitForIdleChatAndClearInputBox(pane, chatName, waitSeconds);
    appendPastedTextToWalkerLog(repoFolder, walkName, PasteKind.Exit, chatName, "/exit");
    sendExitText(pane, chatName);
    if (isPaneGone(pane))
        return;
    setExitState(pane, ExitState.Sent);
    if (isPaneClosedInTime(pane, waitSeconds))
        return;
    console.log(`"${chatName}" did not close in ${waitSeconds} s. Its pane ${pane} stays open and holds no helper place. Chats that got /exit and are open now: ${listExitingPanes(chatName).length}.`);
}

function main(): void {
    const [mode, repoFolder, walkName, pane, chatName, waitText] = process.argv.slice(2);
    if (chatName === undefined)
        throw new Error("Usage: bun closeHelperChat.ts <send|sendFailed> <repoFolder> <walkName> <pane> <chatName> [waitSeconds]");
    if (mode === "sendFailed") {
        setExitState(pane, ExitState.SendFailed);
        console.log(`/exit did not reach "${chatName}" in 3 tries. Its pane ${pane} stays open and holds one helper place.`);
        return;
    }
    sendExit(repoFolder, walkName, pane, chatName, Number(waitText));
}

if (import.meta.main)
    main();
