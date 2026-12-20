// The run files of the active walks of one session, in the session state file. The swap finds a walk of any repo with it.
import { existsSync } from "node:fs";
import { getSessionStatePath, readSessionState, updateSessionState } from "../shared/sessionState.ts";
import { getDispatcherDirectory, getValues, readSettings } from "../shared/settings.ts";
import { readRunFile } from "./walkState.ts";

// The environment value lets a test use its own folder.
export function readSessionStateDirectory(): string {
    const environmentDirectory = process.env.CLAUDE_HOOKS_SESSION_STATE_DIR;
    if (environmentDirectory !== undefined)
        return environmentDirectory;
    return getValues(readSettings(getDispatcherDirectory()), "shared")["CLAUDE_HOOKS_SESSION_STATE_DIR"];
}

export function listRegisteredRunFiles(sessionId: string, stateDirectory: string): string[] {
    return readSessionState(getSessionStatePath(sessionId, stateDirectory)).walkRunFiles ?? [];
}

function isActiveRunFileOfSession(runFilePath: string, sessionId: string): boolean {
    if (!existsSync(runFilePath))
        return false;
    const firstState = readRunFile(runFilePath)[0];
    return firstState.sessionId === sessionId && !firstState.isEnded;
}

// A run file of an ended walk, of a removed repo or of another session leaves the list here.
export function registerRunFile(sessionId: string, runFilePath: string, stateDirectory: string = readSessionStateDirectory()): void {
    updateSessionState(getSessionStatePath(sessionId, stateDirectory), (state) => {
        const runFilePaths = new Set([...(state.walkRunFiles ?? []), runFilePath]);
        state.walkRunFiles = [];
        for (const path of runFilePaths) {
            if (isActiveRunFileOfSession(path, sessionId))
                state.walkRunFiles.push(path);
        }
    });
}
