import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { waitForIdleChatAndClearInputBox } from "./chatPane.ts";
// import { sendTextToChat } from "./chatSend.ts";
import { sendTextThroughModOrTyping } from "./chatModSend.ts";
import { getDispatcherDirectory } from "../../shared/settings.ts";
import { addActiveWalksToHandoffFile } from "./handoffActiveWalks.ts";

// The bodies of these helpers stay in claude-team for now: see plan 2026-11-16, Risk R6.
export { sendExitToChat, sendTextToChat } from "./chatSend.ts";

export function listHandoffFiles(idleStateDirectory: string, sessionId: string): string[] {
    const idleStateDirectoryExists = existsSync(idleStateDirectory);
    if (!idleStateDirectoryExists)
        return [];
    const fileNameEnd = `-${sessionId.slice(0, 8)}.json`;
    const handoffFiles: string[] = [];
    for (const fileName of readdirSync(idleStateDirectory).sort()) {
        const isSessionFile = fileName.endsWith(fileNameEnd);
        if (isSessionFile)
            handoffFiles.push(`${idleStateDirectory}/${fileName}`);
    }
    return handoffFiles;
}

export function findNewHandoffFile(filesBefore: string[], filesNow: string[]): string | undefined {
    for (const filePath of filesNow) {
        const wasListedBefore = filesBefore.includes(filePath);
        if (!wasListedBefore)
            return filePath;
    }
    return undefined;
}

// export function fillTemplate(template: string, fields: Record<string, string>): string {
//     let filled = template;
//     const keysInTemplate = template.matchAll(/\{(\w+)\}/g);
//     for (const keyMatch of keysInTemplate) {
//         const key = keyMatch[1];
//         if (!(key in fields))
//             throw new Error(`template needs the field ${key}`);
//         filled = filled.replaceAll(`{${key}}`, fields[key]);
//     }
//     return filled;
// }
function readField(fields: Record<string, string>, _placeholder: string, key: string): string {
    if (!(key in fields))
        throw new Error(`template needs the field ${key}`);
    return fields[key];
}

// One pass: text that comes from a field is never filled again.
export function fillTemplate(template: string, fields: Record<string, string>): string {
    return template.replaceAll(/\{(\w+)\}/g, readField.bind(null, fields));
}

export function launchChatInNewWindow(anchorPane: string, workDirectory: string, environmentFlags: string[], paneCommand: string): string {
    // tmux new-window -a rejects a pane id as target: use the window id of the anchor pane
    const anchorWindowResult = tmux_lib.run(["tmux", "display-message", "-p", "-t", anchorPane, "#{window_id}"], { capture_output: true, text: true, check: true });
    const anchorWindow = anchorWindowResult.stdout.trim();
    const newWindowCommand = ["tmux", "new-window", "-d", "-a", "-t", anchorWindow, "-c", workDirectory, "-P", "-F", "#{pane_id}", ...environmentFlags, paneCommand];
    const newWindowResult = tmux_lib.run(newWindowCommand, { capture_output: true, text: true, check: true });
    return newWindowResult.stdout.trim();
}


export function wrapShellWord(text: string): string {
    return "'" + text.replaceAll("'", "'\\''") + "'";
}

export function getGitRootOfWorkDirectory(workDirectory: string): string {
    const gitRootResult = tmux_lib.run(["git", "-C", workDirectory, "rev-parse", "--show-toplevel"], { capture_output: true, text: true, check: false });
    if (gitRootResult.returncode !== 0)
        throw new Error("claude-tmux must start inside a git repository: the handoff file goes to the .idleState folder of the project root");
    return gitRootResult.stdout.trim();
}

export function addSendMessageAllowRuleToProjectSettings(projectRoot: string): void {
    const settingsPath = `${projectRoot}/.claude/settings.json`;
    const settingsFileExists = existsSync(settingsPath);
    const settings = settingsFileExists ? JSON.parse(readFileSync(settingsPath, "utf8")) : {};
    settings.permissions ??= {};
    settings.permissions.allow ??= [];
    const allowsSendMessage = settings.permissions.allow.includes("SendMessage");
    if (allowsSendMessage)
        return;
    settings.permissions.allow.push("SendMessage");
    mkdirSync(`${projectRoot}/.claude`, { recursive: true });
    writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
}

export function listHandoffFilesInDirectories(idleStateDirectories: string[], sessionId: string): string[] {
    const handoffFiles: string[] = [];
    for (const idleStateDirectory of idleStateDirectories)
        handoffFiles.push(...listHandoffFiles(idleStateDirectory, sessionId));
    return handoffFiles;
}

export function waitForNewHandoffFile(idleStateDirectories: string[], sessionId: string, handoffFilesBefore: string[], chatName: string, handoffWaitSeconds: number): string {
    const handoffStartedAt = Date.now();
    let handoffFilePath: string | undefined = undefined;
    while (handoffFilePath === undefined) {
        const waitedSeconds = (Date.now() - handoffStartedAt) / 1000;
        if (waitedSeconds > handoffWaitSeconds)
            throw new Error(`"${chatName}" did not write a handoff file`);
        const handoffFilesNow = listHandoffFilesInDirectories(idleStateDirectories, sessionId);
        handoffFilePath = findNewHandoffFile(handoffFilesBefore, handoffFilesNow);
        if (handoffFilePath === undefined)
            tmux_lib.sleep(2);
    }
    tmux_lib.sleep(5);
    return handoffFilePath;
}

export function sendHandoffCommandAndWaitForFile(pane: string, chatName: string, handoffCommand: string, idleStateDirectories: string[], sessionId: string, dialogWaitSeconds: number, handoffWaitSeconds: number): string {
    const handoffFilesBefore = listHandoffFilesInDirectories(idleStateDirectories, sessionId);
    // sendTextToChat(pane, chatName, handoffCommand, dialogWaitSeconds);
    sendTextThroughModOrTyping(getDispatcherDirectory(), sessionId, pane, chatName, handoffCommand, dialogWaitSeconds);
    const handoffFilePath = waitForNewHandoffFile(idleStateDirectories, sessionId, handoffFilesBefore, chatName, handoffWaitSeconds);
    waitForIdleChatAndClearInputBox(pane, chatName, handoffWaitSeconds);
    addActiveWalksToHandoffFile(handoffFilePath, idleStateDirectories, sessionId);
    return handoffFilePath;
}

export function buildHandoffDoneMarkerPath(dispatcherDirectory: string, sessionId: string): string {
    return `${dispatcherDirectory}/handoff-done/${sessionId}`;
}

export function writeHandoffDoneMarker(dispatcherDirectory: string, sessionId: string): void {
    mkdirSync(`${dispatcherDirectory}/handoff-done`, { recursive: true });
    writeFileSync(buildHandoffDoneMarkerPath(dispatcherDirectory, sessionId), "");
}

export function removeHandoffDoneMarker(dispatcherDirectory: string, sessionId: string): void {
    rmSync(buildHandoffDoneMarkerPath(dispatcherDirectory, sessionId));
}

export function buildHandoffFilePath(idleStateDirectory: string, sessionId: string, now: Date): string {
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hour = String(now.getHours()).padStart(2, "0");
    const minute = String(now.getMinutes()).padStart(2, "0");
    return `${idleStateDirectory}/${year}-${month}-${day}-${hour}${minute}-${sessionId.slice(0, 8)}.json`;
}

export function buildHandoffPathMarkerPath(dispatcherDirectory: string, sessionId: string): string {
    return `${dispatcherDirectory}/handoff-path/${sessionId}`;
}

export function writeHandoffPathMarker(dispatcherDirectory: string, sessionId: string, handoffFilePath: string): void {
    mkdirSync(`${dispatcherDirectory}/handoff-path`, { recursive: true });
    writeFileSync(buildHandoffPathMarkerPath(dispatcherDirectory, sessionId), handoffFilePath);
}

export function removeHandoffPathMarker(dispatcherDirectory: string, sessionId: string): void {
    rmSync(buildHandoffPathMarkerPath(dispatcherDirectory, sessionId), { force: true });
}

export function writeSwapFailedMarker(dispatcherDirectory: string, sessionId: string): void {
    mkdirSync(`${dispatcherDirectory}/swap-failed`, { recursive: true });
    writeFileSync(`${dispatcherDirectory}/swap-failed/${sessionId}`, "");
}
