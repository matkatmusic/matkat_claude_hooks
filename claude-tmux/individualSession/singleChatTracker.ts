import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createTeamFileLock, removeTeamFileLock } from "../teamSession/teamFile.ts";

export function buildTrackerPath(projectRoot: string, sessionId: string): string {
    return `${projectRoot}/.claude_hooks/tmux-sessions/${sessionId}.json`;
}

export function computeNextChatNumber(lastChatNumbers: Record<string, number>, counterName: string, currentChatNumber: number): number {
    const lastChatNumber = lastChatNumbers[counterName] ?? 0;
    return Math.max(lastChatNumber, currentChatNumber) + 1;
}

export function updateTrackerWithNextChatNumber(trackerPath: string, counterName: string, currentChatNumber: number): number {
    createTeamFileLock(trackerPath);
    const lastChatNumbers: Record<string, number> = JSON.parse(readFileSync(trackerPath, "utf8"));
    const nextChatNumber = computeNextChatNumber(lastChatNumbers, counterName, currentChatNumber);
    lastChatNumbers[counterName] = nextChatNumber;
    writeFileSync(trackerPath, JSON.stringify(lastChatNumbers, null, 2) + "\n");
    removeTeamFileLock(trackerPath);
    return nextChatNumber;
}

export function resetTrackerAfterFailedSwap(trackerPath: string, counterName: string, failedChatName: string): void {
    const failedChatNumber = Number(failedChatName.slice(counterName.length + 1));
    createTeamFileLock(trackerPath);
    const lastChatNumbers: Record<string, number> = JSON.parse(readFileSync(trackerPath, "utf8"));
    // a later chat that took a higher number keeps it, so no chat name repeats
    const isFailedChatNumberLast = lastChatNumbers[counterName] === failedChatNumber;
    if (isFailedChatNumberLast) {
        lastChatNumbers[counterName] = failedChatNumber - 1;
        writeFileSync(trackerPath, JSON.stringify(lastChatNumbers, null, 2) + "\n");
    }
    removeTeamFileLock(trackerPath);
}

export function readTmuxOutput(tmuxArguments: string[]): string {
    return execFileSync("tmux", tmuxArguments, { encoding: "utf8" }).trim();
}

export function buildTrackerCleanupHookCommand(trackerFolder: string): string {
    // ponytail: a folder path with ' " or $ breaks this quoting #{hook_session} is the closed session id, like $12; the single quotes keep the $ from the shell
    return `run-shell "rm -f '${trackerFolder}/#{hook_session}.json'"`;
}

function addTrackerCleanupHook(trackerFolder: string): void {
    // a hook set with -t on the session does not fire at session end; the global hook does
    const globalHooks = readTmuxOutput(["show-hooks", "-g"]);
    const hasCleanupHook = globalHooks.includes(`${trackerFolder}/`);
    if (hasCleanupHook)
        return;
    readTmuxOutput(["set-hook", "-ga", "session-closed", buildTrackerCleanupHookCommand(trackerFolder)]);
}

function writeEmptyTrackerFile(trackerPath: string): void {
    mkdirSync(dirname(trackerPath), { recursive: true });
    writeFileSync(trackerPath, "{}\n");
}

function createTrackerFileIfMissing(trackerPath: string): void {
    // the stored file may have been deleted
    const isTrackerFilePresent = existsSync(trackerPath);
    if (!isTrackerFilePresent)
        writeEmptyTrackerFile(trackerPath);
}

export function openTrackerOfPane(pane: string, projectRoot: string): string {
    const trackerOption = "@claude_tmux_tracker";
    const storedTrackerPath = readTmuxOutput(["display-message", "-p", "-t", pane, `#{${trackerOption}}`]);
    if (storedTrackerPath !== "") {
        createTrackerFileIfMissing(storedTrackerPath);
        return storedTrackerPath;
    }
    const sessionId = readTmuxOutput(["display-message", "-p", "-t", pane, "#{session_id}"]);
    const trackerPath = buildTrackerPath(projectRoot, sessionId);
    // a tmux server restart reuses session ids, so a new tracker replaces an old file
    writeEmptyTrackerFile(trackerPath);
    readTmuxOutput(["set-option", "-t", sessionId, trackerOption, trackerPath]);
    addTrackerCleanupHook(dirname(trackerPath));
    return trackerPath;
}
