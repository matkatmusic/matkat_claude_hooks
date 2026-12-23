import { rmSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildHandoffFilePath, fillTemplate, removeHandoffDoneMarker, removeHandoffPathMarker, sendExitToChat, sendHandoffCommandAndWaitForFile, launchChatInNewWindow, writeHandoffDoneMarker, writeHandoffPathMarker } from "../shared/chatSwap.ts";
import { getForegroundProcessIdOfPane, isWindowOfPaneActive, selectWindowOfPane, waitForChatReady, waitForIdleChat, waitForIdleChatAndClearInputBox } from "../shared/chatPane.ts";
import { applySavedRunValues, buildSavedChatValuesPath,buildSingleChatEnvironmentFlags, buildSingleChatName, buildSingleChatPaneCommand, buildSwapRecordPath, writeSwapRecord } from "./singleChat.ts";
import { openTrackerOfPane, updateTrackerWithNextChatNumber } from "./singleChatTracker.ts";

type SettingsValues = ReturnType<typeof getValues>;

interface SwapArguments {
    name: string;
    chatNumberText: string;
    model: string;
    workDirectory: string;
    oldPane: string;
    oldSessionId: string;
    swapPercent: string;
}

interface SwapPlan extends SwapArguments {
    oldChatName: string;
    newChatNumber: number;
    newChatName: string;
    swapRecordPath: string;
    projectRoot: string;
    oldChatProcessId: string;
}

function parseSwapArguments(scriptArguments: string[]): SwapArguments {
    if (scriptArguments.length !== 7)
        throw new Error("usage: swapSingleChat.ts <name> <chatNumber> <model> <workDirectory> <oldPane> <oldSessionId> <swapPercent>");
    const [name, chatNumberText, model, workDirectory, oldPane, oldSessionId, swapPercent] = scriptArguments;
    return { name, chatNumberText, model, workDirectory, oldPane, oldSessionId, swapPercent };
}

function createSwapPlan(swapArguments: SwapArguments, values: SettingsValues): SwapPlan {
    // the old chat runs now, because its Stop hook started this script
    const oldChatProcessId = getForegroundProcessIdOfPane(swapArguments.oldPane);
    const oldChatNumber = Number(swapArguments.chatNumberText);
    const projectRootResult = tmux_lib.run(["git", "-C", swapArguments.workDirectory, "rev-parse", "--show-toplevel"], { capture_output: true, text: true, check: true });
    const projectRoot = projectRootResult.stdout.trim();
    const trackerPath = openTrackerOfPane(swapArguments.oldPane, projectRoot);
    const oldChatName = buildSingleChatName(swapArguments.name, oldChatNumber);
    const newChatNumber = updateTrackerWithNextChatNumber(trackerPath, swapArguments.name, oldChatNumber);
    const newChatName = buildSingleChatName(swapArguments.name, newChatNumber);
    const swapRecordPath = buildSwapRecordPath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], swapArguments.oldSessionId);
    writeSwapRecord(swapRecordPath, { newChatName, newPane: "", isNewChatReady: false });
    return { ...swapArguments, oldChatName, newChatNumber, newChatName, swapRecordPath, projectRoot, oldChatProcessId };
}

function createHandoffOfOldChat(swapPlan: SwapPlan, values: SettingsValues): string {
    const dialogWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_DIALOG_WAIT_SECONDS"]);
    const handoffWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_HANDOFF_WAIT_SECONDS"]);
    waitForIdleChat(swapPlan.oldPane, swapPlan.oldChatName, handoffWaitSeconds);
    const idleStateDirectories = [`${swapPlan.projectRoot}/.idleState`];
    const expectedHandoffFilePath = buildHandoffFilePath(idleStateDirectories[0], swapPlan.oldSessionId, new Date());
    writeHandoffPathMarker(getDispatcherDirectory(), swapPlan.oldSessionId, expectedHandoffFilePath);
    const handoffCommand = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_HANDOFF_COMMAND"], { sessionId: swapPlan.oldSessionId, handoffPath: expectedHandoffFilePath });
    const handoffFilePath = sendHandoffCommandAndWaitForFile(swapPlan.oldPane, swapPlan.oldChatName, handoffCommand, idleStateDirectories, swapPlan.oldSessionId, dialogWaitSeconds, handoffWaitSeconds);
    removeHandoffPathMarker(getDispatcherDirectory(), swapPlan.oldSessionId);
    writeHandoffDoneMarker(getDispatcherDirectory(), swapPlan.oldSessionId);
    return handoffFilePath;
}

function launchNewChat(swapPlan: SwapPlan, values: SettingsValues, handoffFilePath: string): void {
    const takeoverPrompt = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TAKEOVER_PROMPT"], { oldChatName: swapPlan.oldChatName, handoffPath: handoffFilePath });
    const environmentFlags = buildSingleChatEnvironmentFlags(swapPlan.name, swapPlan.newChatNumber, swapPlan.model, swapPlan.workDirectory, swapPlan.swapPercent);
    const paneCommand = buildSingleChatPaneCommand(swapPlan.newChatName, swapPlan.model, takeoverPrompt);
    const isOldWindowActive = isWindowOfPaneActive(swapPlan.oldPane);
    const newPane = launchChatInNewWindow(swapPlan.oldPane, swapPlan.workDirectory, environmentFlags, paneCommand);
    writeSwapRecord(swapPlan.swapRecordPath, { newChatName: swapPlan.newChatName, newPane, isNewChatReady: false });
    waitForChatReady(newPane, swapPlan.newChatName);
    writeSwapRecord(swapPlan.swapRecordPath, { newChatName: swapPlan.newChatName, newPane, isNewChatReady: true });
    if (isOldWindowActive)
        selectWindowOfPane(newPane);
}

function closeOldChat(swapPlan: SwapPlan, values: SettingsValues): void {
    const handoffWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_HANDOFF_WAIT_SECONDS"]);
    const closeWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_CLOSE_WAIT_SECONDS"]);
    // clear text typed into the old chat so /exit works; wait without limit; an ended chat returns at once
    waitForIdleChatAndClearInputBox(swapPlan.oldPane, swapPlan.oldChatName, Number.POSITIVE_INFINITY, swapPlan.oldChatProcessId);
    sendExitToChat(swapPlan.oldPane, swapPlan.oldChatName, handoffWaitSeconds, closeWaitSeconds, swapPlan.oldChatProcessId);
    removeHandoffDoneMarker(getDispatcherDirectory(), swapPlan.oldSessionId);
    rmSync(swapPlan.swapRecordPath);
    // a later resume of the replaced chat must not swap it again with the same chat number
    rmSync(buildSavedChatValuesPath(getDispatcherDirectory(), swapPlan.oldSessionId), { force: true });
    console.log(`swapped "${swapPlan.oldChatName}" for "${swapPlan.newChatName}"`);
}

function main(): void {
    const swapArguments = parseSwapArguments(process.argv.slice(2));
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux");
    const swapPlan = createSwapPlan(swapArguments, values);
    const handoffFilePath = createHandoffOfOldChat(swapPlan, values);
    applySavedRunValues(buildSavedChatValuesPath(getDispatcherDirectory(), swapPlan.oldSessionId), process.env);
    launchNewChat(swapPlan, values, handoffFilePath);
    closeOldChat(swapPlan, values);
}

if (import.meta.main) {
    main();
}
