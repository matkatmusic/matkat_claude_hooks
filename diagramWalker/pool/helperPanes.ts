import { existsSync, readdirSync } from "node:fs";
import { readSwapRecord } from "../../claude-tmux/individualSession/singleChat.ts";
import { listPaneLines } from "../../claude-tmux/shared/chatPane.ts";
import { isChatBusy, isInputBoxEmpty, removeDimText } from "../../claude-tmux/shared/chatScreen.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";

// The close of a chat, held in a pane option, so it ends with the pane. A chat with "sent" holds no helper place.
export enum ExitState {
    Sending = "sending",
    Sent = "sent",
    SendFailed = "sendFailed",
}

// contextPercent: the context-exit mod of the chat writes it at the end of a turn
// jobWalkName and releasedAtSeconds are pane options, so they stay when sortDebt empties jobs.json
export interface HelperPane { pane: string; chatName: string; exitState?: ExitState; contextPercent?: number; jobWalkName?: string; releasedAtSeconds?: number }

export function setJobWalkName(pane: string, walkName: string): void {
    tmux_lib.run(["tmux", "set-option", "-p", "-t", pane, "@pool_job_walk", walkName], { capture_output: true, text: true, check: true });
    tmux_lib.run(["tmux", "set-option", "-p", "-u", "-t", pane, "@pool_released_at"], { capture_output: true, text: true, check: true });
}

export function setReleasedAt(pane: string): void {
    const releasedAtSeconds = String(Math.floor(Date.now() / 1000));
    tmux_lib.run(["tmux", "set-option", "-p", "-t", pane, "@pool_released_at", releasedAtSeconds], { capture_output: true, text: true, check: true });
}

export function clearContextPercent(pane: string): void {
    tmux_lib.run(["tmux", "set-option", "-p", "-u", "-t", pane, "@context_percent"], { capture_output: true, text: true, check: true });
}

export function setExitState(pane: string, exitState: ExitState): void {
    tmux_lib.run(["tmux", "set-option", "-p", "-t", pane, "@pool_exit_state", exitState], { capture_output: true, text: true, check: true });
    const exitAtSeconds = String(Math.floor(Date.now() / 1000));
    tmux_lib.run(["tmux", "set-option", "-p", "-t", pane, "@pool_exit_at", exitAtSeconds], { capture_output: true, text: true, check: true });
}

export function isExitStateOlderThan(pane: string, seconds: number): boolean {
    const query = tmux_lib.run(["tmux", "display-message", "-p", "-t", pane, "#{@pool_exit_at}"], { capture_output: true, text: true, check: true });
    const exitAtText = query.stdout.trim();
    if (exitAtText === "")
        return false;
    return Date.now() / 1000 - Number(exitAtText) > seconds;
}

// tmux wraps the name in quote and backslash characters. Only the first --name counts.
function readStartChatName(startCommand: string): string {
    const nameFlag = "--name ";
    const nameFlagIndex = startCommand.indexOf(nameFlag);
    if (nameFlagIndex === -1)
        return "";
    const quotedName = startCommand.slice(nameFlagIndex + nameFlag.length).replace(/^['"\\]+/, "");
    return quotedName.split(/['"\\]/)[0];
}

function isHelperChatName(chatName: string, sessionName: string): boolean {
    const helperPrefix = `${sessionName} helper `;
    if (!chatName.startsWith(helperPrefix))
        return false;
    return /^\d+$/.test(chatName.slice(helperPrefix.length));
}

// optionValues: the @context_percent, @pool_job_walk and @pool_released_at of the pane, "" when not set
function buildHelperPane(pane: string, chatName: string, exitState: string, optionValues: string[]): HelperPane {
    const [contextPercent, jobWalkName, releasedAt] = optionValues;
    const helperPane: HelperPane = exitState === "" ? { pane, chatName } : { pane, chatName, exitState: exitState as ExitState };
    if (contextPercent !== "")
        helperPane.contextPercent = Number(contextPercent);
    if (jobWalkName !== "")
        helperPane.jobWalkName = jobWalkName;
    if (releasedAt !== "")
        helperPane.releasedAtSeconds = Number(releasedAt);
    return helperPane;
}

export function listHelperPanes(sessionName: string): HelperPane[] {
    const helperPanes: HelperPane[] = [];
    // for (const paneLine of listPaneLines("#{session_name}\t#{pane_id}\t#{@pool_exit_state}\t#{pane_start_command}")) {
    //     const [listedSessionName, pane, exitState, startCommand] = paneLine.split("\t");
    for (const paneLine of listPaneLines("#{session_name}\t#{pane_id}\t#{@pool_exit_state}\t#{pane_start_command}\t#{@context_percent}\t#{@pool_job_walk}\t#{@pool_released_at}")) {
        const [listedSessionName, pane, exitState, startCommand, ...optionValues] = paneLine.split("\t");
        if (listedSessionName === sessionName) {
            const chatName = readStartChatName(startCommand);
            if (isHelperChatName(chatName, sessionName))
                helperPanes.push(buildHelperPane(pane, chatName, exitState, optionValues));
        }
    }
    return helperPanes;
}

export function existsHelperSwapRecord(sessionName: string, stateDirectory: string): boolean {
    const recordFolder = `${stateDirectory}/claude-tmux`;
    // the folder does not exist before the first swap
    if (!existsSync(recordFolder))
        return false;
    for (const fileName of readdirSync(recordFolder)) {
        const swapRecord = readSwapRecord(`${recordFolder}/${fileName}`);
        const isHelperSwapRecord = swapRecord.newChatName.startsWith(`${sessionName} helper `);
        if (isHelperSwapRecord)
            return true;
    }
    return false;
}

// A dim suggestion is not typed text, but the dim interrupt hint still means busy.
function isPaneFree(pane: string): boolean {
    const isBusy = isChatBusy(tmux_lib.tmux_capturePane(pane));
    if (isBusy)
        return false;
    const captureCommand = ["tmux", "capture-pane", "-e", "-p", "-t", pane];
    const colorScreen = tmux_lib.run(captureCommand, { capture_output: true, text: true, check: true }).stdout;
    return isInputBoxEmpty(removeDimText(colorScreen));
}

export function listFreeHelperPanes(panes: HelperPane[], openJobs: { chatName: string }[]): HelperPane[] {
    const busyChatNames = new Set<string>();
    for (const openJob of openJobs)
        busyChatNames.add(openJob.chatName);
    const freePanes: HelperPane[] = [];
    for (const helperPane of panes) {
        // a chat that got /exit never gets a job
        const hasOpenJob = busyChatNames.has(helperPane.chatName) || helperPane.exitState !== undefined;
        if (!hasOpenJob) {
            if (isPaneFree(helperPane.pane))
                freePanes.push(helperPane);
        }
    }
    return freePanes;
}
