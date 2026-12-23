import { appendFileSync } from "node:fs";
import { getDispatcherDirectory } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { isBackgroundWorkDialogOpen, isDialogOpen, isMessageInInputBox } from "./chatScreen.ts";
import { isChatProcessEnded, listPaneLines } from "./chatPane.ts";

function waitForNoOpenDialog(pane: string, chatName: string, dialogWaitSeconds: number): void {
    let dialogIsOpen = true;
    for (let waitedSeconds = 0; waitedSeconds < dialogWaitSeconds; waitedSeconds++) {
        dialogIsOpen = isDialogOpen(tmux_lib.tmux_capturePane(pane));
        if (!dialogIsOpen)
            break;
        tmux_lib.sleep(1);
    }
    if (dialogIsOpen)
        throw new Error(`the chat "${chatName}" has an open dialog`);
}

function sendPasteToPane(pane: string, text: string): void {
    const bufferName = `claude-tmux-${process.pid}`;
    tmux_lib.run(["tmux", "set-buffer", "-b", bufferName, "--", text], { capture_output: true, text: true, check: true });
    tmux_lib.run(["tmux", "paste-buffer", "-p", "-d", "-b", bufferName, "-t", pane], { capture_output: true, text: true, check: true });
}

// The screen shows why no input box was found. Git ignores this log.
function writeScreenToSwapLog(pane: string, chatName: string): void {
    const sizeResult = tmux_lib.run(["tmux", "display-message", "-p", "-t", pane, "#{pane_width}x#{pane_height}"], { capture_output: true, text: true, check: true });
    const header = `send failed for "${chatName}" in pane ${pane} of size ${sizeResult.stdout.trim()}. The screen:`;
    const screen = tmux_lib.tmux_capturePane(pane);
    // appendFileSync(`${getDispatcherDirectory()}/claude-tmux-swap.log`, `${header}\n${screen}\n`);
    // A test names its own log here, so the real swap log gets no test text.
    const swapLogPath = process.env.CLAUDE_HOOKS_SWAP_LOG_PATH ?? `${getDispatcherDirectory()}/claude-tmux-swap.log`;
    appendFileSync(swapLogPath, `${header}\n${screen}\n`);
}

function waitForTextInInputBox(pane: string, chatName: string, text: string): void {
    const appearPollSeconds = 0.25;
    const appearPolls = 240;
    let textIsInInputBox = false;
    for (let poll = 0; poll < appearPolls; poll++) {
        textIsInInputBox = isMessageInInputBox(tmux_lib.tmux_capturePane(pane), text);
        if (textIsInInputBox)
            break;
        tmux_lib.sleep(appearPollSeconds);
    }
    if (!textIsInInputBox) {
        writeScreenToSwapLog(pane, chatName);
        throw new Error(`the text did not appear in the input box of "${chatName}"`);
    }
}

function waitForInputBoxToSubmit(pane: string, chatName: string, text: string): boolean {
    const submitWaitSeconds = 10;
    for (let waitedSeconds = 0; waitedSeconds < submitWaitSeconds; waitedSeconds++) {
        tmux_lib.sleep(1);
        const screen = tmux_lib.tmux_capturePane(pane);
        const screenHasOpenDialog = isDialogOpen(screen);
        if (screenHasOpenDialog)
            throw new Error(`a dialog opened in "${chatName}" during the send`);
        const inputBoxStillHoldsText = isMessageInInputBox(screen, text);
        if (!inputBoxStillHoldsText)
            return true;
    }
    return false;
}

function sendEnterUntilSubmitted(pane: string, chatName: string, text: string): void {
    const submitPasses = 6;
    // The old loop gave up after about 7.5 seconds.
    for (let pass = 0; pass < submitPasses; pass++) {
        tmux_lib.tmux_sendEnter(pane);
        const isSubmitted = waitForInputBoxToSubmit(pane, chatName, text);
        if (isSubmitted)
            return;
    }
    throw new Error(`the message to "${chatName}" was not submitted`);
}

export function sendTextToChat(pane: string, chatName: string, text: string, dialogWaitSeconds: number): void {
    waitForNoOpenDialog(pane, chatName, dialogWaitSeconds);
    sendPasteToPane(pane, text);
    waitForTextInInputBox(pane, chatName, text);
    sendEnterUntilSubmitted(pane, chatName, text);
}

function isPaneOpen(pane: string): boolean {
    // const paneListResult = tmux_lib.run(["tmux", "list-panes", "-a", "-F", "#{pane_id}"], { capture_output: true, text: true, check: true });
    // return paneListResult.stdout.split("\n").includes(pane);
    return listPaneLines("#{pane_id}").includes(pane);
}

function sendExitCommandToPane(pane: string): void {
    const bufferName = `claude-tmux-${process.pid}`;
    tmux_lib.run(["tmux", "set-buffer", "-b", bufferName, "--", "/exit"], { capture_output: true, text: true, check: true });
    tmux_lib.run(["tmux", "paste-buffer", "-p", "-d", "-b", bufferName, "-t", pane], { capture_output: true, text: true, check: false });
    tmux_lib.sleep(1);
    tmux_lib.tmux_sendEnter(pane);
    tmux_lib.sleep(1);
}

function sendAnswerToBackgroundWorkDialog(pane: string, elapsedSeconds: number, helperWaitSeconds: number, mustSendExit: boolean): boolean {
    const exitRetrySeconds = 10;
    const isHelperWaitOver = elapsedSeconds >= helperWaitSeconds;
    if (isHelperWaitOver) {
        tmux_lib.tmux_sendEnter(pane);
        tmux_lib.sleep(1);
        return mustSendExit;
    }
    tmux_lib.run(["tmux", "send-keys", "-t", pane, "Escape"], { capture_output: true, text: true, check: false });
    tmux_lib.sleep(exitRetrySeconds);
    return true;
}

function retryExitWithoutDialog(pane: string, screen: string, mustSendExit: boolean): boolean {
    if (mustSendExit) {
        sendExitCommandToPane(pane);
        return false;
    }
    const isExitStillInInputBox = isMessageInInputBox(screen, "/exit");
    if (isExitStillInInputBox)
        tmux_lib.tmux_sendEnter(pane);
    tmux_lib.sleep(1);
    return mustSendExit;
}

function executeExitStepOnOpenPane(pane: string, elapsedSeconds: number, helperWaitSeconds: number, mustSendExit: boolean): boolean {
    const captureResult = tmux_lib.run(["tmux", "capture-pane", "-p", "-t", pane], { capture_output: true, text: true, check: false });
    const screen = captureResult.stdout;
    const isDialogOpen = isBackgroundWorkDialogOpen(screen);
    if (isDialogOpen)
        return sendAnswerToBackgroundWorkDialog(pane, elapsedSeconds, helperWaitSeconds, mustSendExit);
    return retryExitWithoutDialog(pane, screen, mustSendExit);
}

// a pane of the user's shell stays open after the chat ends; a key there would reach the shell
function isChatStillOpen(pane: string, chatProcessId: string | undefined): boolean {
    const isChatEnded = isChatProcessEnded(pane, chatProcessId);
    if (isChatEnded)
        return false;
    return isPaneOpen(pane);
}

export function sendExitToChat(pane: string, chatName: string, helperWaitSeconds: number, closeWaitSeconds: number, chatProcessId?: string): void {
    const startedAt = Date.now();
    let mustSendExit = true;
    let isPaneStillOpen = true;
    while (isPaneStillOpen) {
        const elapsedSeconds = (Date.now() - startedAt) / 1000;
        const isCloseWaitOver = elapsedSeconds > helperWaitSeconds + closeWaitSeconds;
        if (isCloseWaitOver)
            throw new Error(`"${chatName}" did not close`);
        isPaneStillOpen = isChatStillOpen(pane, chatProcessId);
        if (isPaneStillOpen)
            mustSendExit = executeExitStepOnOpenPane(pane, elapsedSeconds, helperWaitSeconds, mustSendExit);
    }
}
