import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { hasBackgroundWorkDialog, hasOpenDialog, inputBoxHoldsMessage } from "./chatScreen.ts";

function waitForNoOpenDialog(pane: string, chatName: string, dialogWaitSeconds: number): void {
    let dialogIsOpen = true;
    for (let waitedSeconds = 0; waitedSeconds < dialogWaitSeconds; waitedSeconds++) {
        dialogIsOpen = hasOpenDialog(tmux_lib.tmux_capturePane(pane));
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

function waitForTextInInputBox(pane: string, chatName: string, text: string): void {
    const appearPollSeconds = 0.25;
    const appearPolls = 240;
    let textIsInInputBox = false;
    for (let poll = 0; poll < appearPolls; poll++) {
        textIsInInputBox = inputBoxHoldsMessage(tmux_lib.tmux_capturePane(pane), text);
        if (textIsInInputBox)
            break;
        tmux_lib.sleep(appearPollSeconds);
    }
    if (!textIsInInputBox)
        throw new Error(`the text did not appear in the input box of "${chatName}"`);
}

function waitForInputBoxToSubmit(pane: string, chatName: string, text: string): boolean {
    const submitWaitSeconds = 10;
    for (let waitedSeconds = 0; waitedSeconds < submitWaitSeconds; waitedSeconds++) {
        tmux_lib.sleep(1);
        const screen = tmux_lib.tmux_capturePane(pane);
        const screenHasOpenDialog = hasOpenDialog(screen);
        if (screenHasOpenDialog)
            throw new Error(`a dialog opened in "${chatName}" during the send`);
        const inputBoxStillHoldsText = inputBoxHoldsMessage(screen, text);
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
    const paneListResult = tmux_lib.run(["tmux", "list-panes", "-a", "-F", "#{pane_id}"], { capture_output: true, text: true, check: true });
    return paneListResult.stdout.split("\n").includes(pane);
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
    const isExitStillInInputBox = inputBoxHoldsMessage(screen, "/exit");
    if (isExitStillInInputBox)
        tmux_lib.tmux_sendEnter(pane);
    tmux_lib.sleep(1);
    return mustSendExit;
}

function executeExitStepOnOpenPane(pane: string, elapsedSeconds: number, helperWaitSeconds: number, mustSendExit: boolean): boolean {
    const captureResult = tmux_lib.run(["tmux", "capture-pane", "-p", "-t", pane], { capture_output: true, text: true, check: false });
    const screen = captureResult.stdout;
    const isDialogOpen = hasBackgroundWorkDialog(screen);
    if (isDialogOpen)
        return sendAnswerToBackgroundWorkDialog(pane, elapsedSeconds, helperWaitSeconds, mustSendExit);
    return retryExitWithoutDialog(pane, screen, mustSendExit);
}

export function sendExitToChat(pane: string, chatName: string, helperWaitSeconds: number, closeWaitSeconds: number): void {
    const startedAt = Date.now();
    let mustSendExit = true;
    let isPaneStillOpen = true;
    while (isPaneStillOpen) {
        const elapsedSeconds = (Date.now() - startedAt) / 1000;
        if (elapsedSeconds > helperWaitSeconds + closeWaitSeconds)
            throw new Error(`"${chatName}" did not close`);
        isPaneStillOpen = isPaneOpen(pane);
        if (isPaneStillOpen)
            mustSendExit = executeExitStepOnOpenPane(pane, elapsedSeconds, helperWaitSeconds, mustSendExit);
    }
}
