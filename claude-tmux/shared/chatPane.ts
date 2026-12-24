import { existsSync, readdirSync, readFileSync } from "node:fs";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { CalledProcessError } from "../../tests/external/tmux_lib/tmuxLibInternalErrors.ts";
import { isBackgroundWorkDialogOpen, isChatBusy, isInputBoxEmpty, removeDimText } from "./chatScreen.ts";

export function waitForChatReady(pane: string, chatName: string): void {
    const readinessCode = tmux_lib.tmux_waitForClaudeReadiness(pane);
    if (readinessCode !== 0)
        throw new Error(`${chatName} did not become ready in pane ${pane}`);
}

// Claude keeps one <pid>.json for each open chat. Its tmux value ends with the pane id.
export function findSessionIdOfPane(sessionsFolder: string, pane: string, chatName: string): string | undefined {
    if (!existsSync(sessionsFolder))
        return undefined;
    for (const fileName of readdirSync(sessionsFolder)) {
        if (!fileName.endsWith(".json"))
            continue;
        const record = readSessionRecord(`${sessionsFolder}/${fileName}`);
        const isSameName = record.name === chatName;
        const isSamePane = record.tmux?.endsWith(`.${pane}`);
        if (isSameName && isSamePane)
            return record.sessionId;
    }
    return undefined;
}

// a chat can close and remove its file after the folder is listed
function readSessionRecord(recordPath: string): { name?: string; tmux?: string; sessionId?: string } {
    if (!existsSync(recordPath))
        return {};
    return JSON.parse(readFileSync(recordPath, "utf8"));
}

export function isChatIdle(screen: string): boolean {
    const isBusy = isChatBusy(screen);
    if (isBusy)
        return false;
    return isInputBoxEmpty(screen);
}

function closeExitDialogIfOpen(pane: string, screen: string): void {
    const isExitDialogOpen = isBackgroundWorkDialogOpen(screen);
    if (isExitDialogOpen)
        tmux_lib.run(["tmux", "send-keys", "-t", pane, "Escape"], { capture_output: true, text: true, check: true });
}

function assertPaneIsOpen(pane: string, chatName: string): void {
    const isOpen = isPaneOpen(pane);
    if (!isOpen)
        throw new Error(`"${chatName}" is gone: the tmux pane ${pane} does not exist`);
}

function isPaneInputBoxEmpty(pane: string): boolean {
    const captureResult = tmux_lib.run(["tmux", "capture-pane", "-e", "-p", "-t", pane], { capture_output: true, text: true, check: true });
    const screenWithoutDimText = removeDimText(captureResult.stdout);
    return isInputBoxEmpty(screenWithoutDimText);
}

function getScreenOfChatBeforeWaitEnds(pane: string, chatName: string, waitStartedAt: number, waitSeconds: number): string {
    const waitedSeconds = (Date.now() - waitStartedAt) / 1000;
    if (waitedSeconds > waitSeconds)
        throw new Error(`"${chatName}" is not idle: it is busy or its input box holds text`);
    assertPaneIsOpen(pane, chatName);
    const screen = tmux_lib.tmux_capturePane(pane);
    closeExitDialogIfOpen(pane, screen);
    return screen;
}

export function waitForIdleChat(pane: string, chatName: string, waitSeconds: number): void {
    const waitStartedAt = Date.now();
    let isIdle = false;
    while (!isIdle) {
        const screen = getScreenOfChatBeforeWaitEnds(pane, chatName, waitStartedAt, waitSeconds);
        const isBusy = isChatBusy(screen);
        if (!isBusy)
            isIdle = isPaneInputBoxEmpty(pane);
        if (!isIdle)
            tmux_lib.sleep(1);
    }
}

// The tmux server ends with its last session, so no server means no pane.
export function listPaneLines(format: string): string[] {
    const listCommand = ["tmux", "list-panes", "-a", "-F", format];
    const result = tmux_lib.run(listCommand, { capture_output: true, text: true, check: false });
    const isServerGone = result.stderr.startsWith("no server running on ");
    if (isServerGone)
        return [];
    const hasFailed = result.returncode !== 0;
    if (hasFailed)
        throw new CalledProcessError(result.returncode, listCommand, result.stdout, result.stderr);
    return result.stdout.split("\n");
}

// The foreground process of a pane: the chat, else the shell. Empty if closed.
export function getForegroundProcessIdOfPane(pane: string): string {
    // const paneListResult = tmux_lib.run(["tmux", "list-panes", "-a", "-F", "#{pane_id} #{pane_pid}"], { capture_output: true, text: true, check: true });
    // for (const paneLine of paneListResult.stdout.split("\n")) {
    for (const paneLine of listPaneLines("#{pane_id} #{pane_pid}")) {
        const [listedPane, panePid] = paneLine.split(" ");
        if (listedPane === pane)
            return tmux_lib.run(["ps", "-o", "tpgid=", "-p", panePid], { capture_output: true, text: true, check: false }).stdout.trim();
    }
    return "";
}

// No process id: the caller's chat closes its pane when it ends, so the pane tells.
export function isChatProcessEnded(pane: string, chatProcessId: string | undefined): boolean {
    if (chatProcessId === undefined)
        return false;
    return getForegroundProcessIdOfPane(pane) !== chatProcessId;
}

function executeClearStepOnChat(pane: string, chatName: string, waitStartedAt: number, waitSeconds: number): boolean {
    const screen = getScreenOfChatBeforeWaitEnds(pane, chatName, waitStartedAt, waitSeconds);
    const isBoxEmpty = isPaneInputBoxEmpty(pane);
    // Claude Code docs: Ctrl-E first reaches the line end, then Ctrl-U clears across lines
    if (!isBoxEmpty)
        tmux_lib.run(["tmux", "send-keys", "-t", pane, "C-e", "C-u"], { capture_output: true, text: true, check: true });
    let isIdle = false;
    const isBusy = isChatBusy(screen);
    if (!isBusy)
        isIdle = isBoxEmpty;
    if (!isIdle)
        tmux_lib.sleep(1);
    return isIdle;
}

export function waitForIdleChatAndClearInputBox(pane: string, chatName: string, waitSeconds: number, chatProcessId?: string): void {
    const waitStartedAt = Date.now();
    let isIdle = false;
    while (!isIdle) {
        const isChatEnded = isChatProcessEnded(pane, chatProcessId);
        if (isChatEnded)
            return;
        isIdle = executeClearStepOnChat(pane, chatName, waitStartedAt, waitSeconds);
    }
}

function isPaneOpen(pane: string): boolean {
    // tmux_paneExists answers true for a missing pane, so list the panes instead
    const paneListResult = tmux_lib.run(["tmux", "list-panes", "-a", "-F", "#{pane_id}"], { capture_output: true, text: true, check: true });
    const paneIds = paneListResult.stdout.split("\n");
    return paneIds.includes(pane);
}

export function closePaneIfOpen(pane: string): void {
    const isOpen = isPaneOpen(pane);
    if (isOpen)
        tmux_lib.tmux_killPane(pane);
}

export function selectWindowOfPane(pane: string): void {
    // tmux rejects a pane id as a window target, so use the window id of the pane
    const windowResult = tmux_lib.run(["tmux", "display-message", "-p", "-t", pane, "#{window_id}"], { capture_output: true, text: true, check: true });
    const windowId = windowResult.stdout.trim();
    tmux_lib.run(["tmux", "select-window", "-t", windowId], { capture_output: true, text: true, check: true });
}

export function isWindowOfPaneActive(pane: string): boolean {
    const windowActiveResult = tmux_lib.run(["tmux", "display-message", "-p", "-t", pane, "#{window_active}"], { capture_output: true, text: true, check: true });
    return windowActiveResult.stdout.trim() === "1";
}
