#!/usr/bin/env bun
// First prompt only: hands the model the recent .idleState files; skips when the prompt runs catch-up.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { getSetting } from "../shared/settings.ts";
import { getSessionStatePath, readSessionState, updateSessionState, type SessionState } from "../shared/sessionState.ts";

interface ReaderInput {
    cwd: string;
    settings?: Record<string, string>;
}

function getIdleStateFolderName(): string {
    return ".idleState";
}

function isSearchEnd(dir: string, parent: string): boolean {
    const isRepoRoot = existsSync(`${dir}/.git`);
    const isFilesystemRoot = parent === dir;
    return isRepoRoot || isFilesystemRoot;
}

export function findIdleStateFolder(cwd: string): string {
    let dir = cwd;
    while (true) {
        const candidate = `${dir}/${getIdleStateFolderName()}`;
        const hasCandidate = existsSync(candidate);
        if (hasCandidate)
            return candidate;
        const parent = dirname(dir);
        const searchEnds = isSearchEnd(dir, parent);
        if (searchEnds)
            return `${cwd}/${getIdleStateFolderName()}`;
        dir = parent;
    }
}

function isRecentStateFile(path: string, name: string, nowMs: number, windowMs: number): boolean {
    const isJsonFile = name.endsWith(".json");
    if (!isJsonFile)
        return false;
    const isMergedFile = name.endsWith("-merged.json");
    if (isMergedFile)
        return false;
    return nowMs - statSync(path).mtimeMs < windowMs;
}

export function findRecentStateFiles(folder: string, nowMs: number, windowMs: number): string[] {
    const hasFolder = existsSync(folder);
    if (!hasFolder)
        return [];
    const paths: string[] = [];
    for (const name of readdirSync(folder).sort()) {
        const path = `${folder}/${name}`;
        const isRecent = isRecentStateFile(path, name, nowMs, windowMs);
        if (isRecent)
            paths.push(path);
    }
    return paths;
}

export function buildStateContext(folder: string, nowMs: number, windowMs: number): string {
    const paths = findRecentStateFiles(folder, nowMs, windowMs);
    if (paths.length === 0)
        return "";
    const text = `Tell me about the recent work written in the state files ${paths.join(", ")}`;
    return text;
}

function saveIdleStateFiles(statePath: string, idleStateFiles: string[]): void {
    function setIdleStateFiles(freshState: SessionState): void {
        freshState.idleStateFiles = idleStateFiles;
    }
    updateSessionState(statePath, setIdleStateFiles);
}

function printRecentStateContext(input: ReaderInput, statePath: string): void {
    const folder = findIdleStateFolder(input.cwd);
    const windowMs = Number(getSetting(input, "CLAUDE_HOOKS_IDLE_STATE_WINDOW_MS"));
    const paths = findRecentStateFiles(folder, Date.now(), windowMs);
    saveIdleStateFiles(statePath, paths);
    const context = buildStateContext(folder, Date.now(), windowMs);
    if (context !== "")
        console.log(context);
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const statePath = getSessionStatePath(input.transcript_path, getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR"));
    const state = readSessionState(statePath);
    const isLaterPrompt = state.idleStateFiles !== undefined;
    if (isLaterPrompt)
        process.exit(0);
    const firstWord = input.prompt.trim().split(/\s+/)[0];
    const isCatchUpPrompt = firstWord === "/catch-up" || firstWord === "/matkat-hooks:catch-up";
    if (isCatchUpPrompt) {
        saveIdleStateFiles(statePath, []);
        process.exit(0);
    }
    printRecentStateContext(input, statePath);
}

if (import.meta.main) {
    main();
}
