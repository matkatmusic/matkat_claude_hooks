// #!/usr/bin/env bun
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { createTeamFileLock, removeTeamFileLock } from "./fileLock.ts";
// One JSON file per session holds every hook's per-session state.

export interface Sitting {
    start: number;
    turns: number;
    end: number | "";
    tokensIn: number;
    tokensOut: number;
}

export interface SessionState {
    sittings?: Sitting[];
    ambiguity?: { count: number; lastFired: number };
    ponytailUltraInvoked?: boolean;
    idleStateFiles?: string[];
    editedFiles?: string[];
    lastCommitCheckSeconds?: number;
    walkRunFiles?: string[];
}

export function getSessionStatePath(transcriptPathOrSessionId: string, stateDir: string): string {
    const hasNoStateDir = stateDir === undefined;
    if (hasNoStateDir)
        throw new Error(`getSessionStatePath needs a state folder for ${transcriptPathOrSessionId}`);
    const sessionId = basename(transcriptPathOrSessionId).replace(/\.jsonl$/, "");
    return `${stateDir}/${sessionId}.json`;
}

export function readSessionState(path: string): SessionState {
    const stateFileExists = existsSync(path);
    if (!stateFileExists)
        return {};
    return JSON.parse(readFileSync(path, "utf8"));
}

// ponytail: no lock here. A caller that changes the state uses updateSessionState.
export function writeSessionState(path: string, state: SessionState): void {
    mkdirSync(dirname(path), { recursive: true });
    const temporaryPath = `${path}.${process.pid}.tmp`;
    writeFileSync(temporaryPath, JSON.stringify(state));
    renameSync(temporaryPath, path);
}

// The change must be quick: another writer takes over a lock that is 30 seconds old.
export function updateSessionState<State extends SessionState = SessionState>(path: string, change: (state: State) => void): void {
    // the lock cannot be made in a missing folder
    mkdirSync(dirname(path), { recursive: true });
    createTeamFileLock(path);
    const state = readSessionState(path) as State;
    change(state);
    writeSessionState(path, state);
    removeTeamFileLock(path);
}
