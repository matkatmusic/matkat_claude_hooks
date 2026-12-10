import { existsSync, rmSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildHandoffDoneMarkerPath, fillTemplate, removeHandoffPathMarker, writeSwapFailedMarker } from "../shared/chatSwap.ts";
import { closePaneIfOpen } from "../shared/chatPane.ts";
import { buildSavedChatValuesPath, buildSingleChatName, buildSwapRecordPath, getSwapFailedAction, readSwapRecord } from "./singleChat.ts";
import { openTrackerOfPane, resetTrackerAfterFailedSwap } from "./singleChatTracker.ts";
import type { SingleChatSwapRecord } from "./singleChat.ts";

type SettingsValues = ReturnType<typeof getValues>;

interface FailedSwapArguments {
    name: string;
    chatNumberText: string;
    workDirectory: string;
    oldPane: string;
    oldSessionId: string;
}

function parseFailedSwapArguments(scriptArguments: string[]): FailedSwapArguments {
    if (scriptArguments.length !== 7)
        throw new Error("usage: swapSingleChatFailed.ts <name> <chatNumber> <model> <workDirectory> <oldPane> <oldSessionId> <swapPercent>");
    const [name, chatNumberText, , workDirectory, oldPane, oldSessionId] = scriptArguments;
    return { name, chatNumberText, workDirectory, oldPane, oldSessionId };
}

function readAndRemoveSwapRecord(values: SettingsValues, oldSessionId: string): SingleChatSwapRecord | undefined {
    const swapRecordPath = buildSwapRecordPath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], oldSessionId);
    const hasSwapRecord = existsSync(swapRecordPath);
    const swapRecord = hasSwapRecord ? readSwapRecord(swapRecordPath) : undefined;
    rmSync(swapRecordPath, { force: true });
    return swapRecord;
}

function resetTrackerOfFailedSwap(failedSwapArguments: FailedSwapArguments, swapRecord: SingleChatSwapRecord): void {
    const projectRootResult = tmux_lib.run(["git", "-C", failedSwapArguments.workDirectory, "rev-parse", "--show-toplevel"], { capture_output: true, text: true, check: true });
    const trackerPath = openTrackerOfPane(failedSwapArguments.oldPane, projectRootResult.stdout.trim());
    resetTrackerAfterFailedSwap(trackerPath, failedSwapArguments.name, swapRecord.newChatName);
}

function resetSwap(failedSwapArguments: FailedSwapArguments, swapRecord: SingleChatSwapRecord | undefined, swapFailedAction: ReturnType<typeof getSwapFailedAction>): void {
    if (swapFailedAction === "closeNewChatAndUndoSwap")
        closePaneIfOpen(swapRecord!.newPane);
    // a swap record exists only after the new number is taken, so give that number back
    if (swapRecord !== undefined)
        resetTrackerOfFailedSwap(failedSwapArguments, swapRecord);
}

function markSwapAsFailed(oldSessionId: string): void {
    rmSync(buildHandoffDoneMarkerPath(getDispatcherDirectory(), oldSessionId), { force: true });
    removeHandoffPathMarker(getDispatcherDirectory(), oldSessionId);
    writeSwapFailedMarker(getDispatcherDirectory(), oldSessionId);
}

function notifyClientsOfFailedSwap(oldPane: string, values: SettingsValues): void {
    const failedNotice = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_SWAP_FAILED_NOTICE"], { logPath: `${getDispatcherDirectory()}/claude-tmux-swap.log` });
    const sessionIdResult = tmux_lib.run(["tmux", "display-message", "-p", "-t", oldPane, "#{session_id}"], { capture_output: true, text: true, check: true });
    const clientListResult = tmux_lib.run(["tmux", "list-clients", "-t", sessionIdResult.stdout.trim(), "-F", "#{client_name}"], { capture_output: true, text: true, check: true });
    for (const clientName of clientListResult.stdout.split("\n")) {
        if (clientName !== "")
            tmux_lib.run(["tmux", "display-message", "-d", "10000", "-c", clientName, failedNotice], { capture_output: true, text: true, check: true });
    }
}

function executeFailedSwapUndo(failedSwapArguments: FailedSwapArguments, swapRecord: SingleChatSwapRecord | undefined, swapFailedAction: ReturnType<typeof getSwapFailedAction>, values: SettingsValues): void {
    resetSwap(failedSwapArguments, swapRecord, swapFailedAction);
    markSwapAsFailed(failedSwapArguments.oldSessionId);
    notifyClientsOfFailedSwap(failedSwapArguments.oldPane, values);
}

// the new chat has the next number, so a resume of the old chat must not swap again
function removeSavedValuesOfReplacedChat(oldSessionId: string): void {
    rmSync(buildSavedChatValuesPath(getDispatcherDirectory(), oldSessionId), { force: true });
}

function main(): void {
    const failedSwapArguments = parseFailedSwapArguments(process.argv.slice(2));
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux");
    const oldChatName = buildSingleChatName(failedSwapArguments.name, Number(failedSwapArguments.chatNumberText));
    const swapRecord = readAndRemoveSwapRecord(values, failedSwapArguments.oldSessionId);
    const swapFailedAction = getSwapFailedAction(swapRecord);
    if (swapFailedAction === "keepNewChat") {
        removeSavedValuesOfReplacedChat(failedSwapArguments.oldSessionId);
        console.log(`swap of "${oldChatName}" failed after "${swapRecord!.newChatName}" became ready. "${oldChatName}" stays open: close its window by hand.`);
        process.exit(0);
    }
    executeFailedSwapUndo(failedSwapArguments, swapRecord, swapFailedAction, values);
    console.log(`swap of "${oldChatName}" failed and was undone`);
}

if (import.meta.main) {
    main();
}
