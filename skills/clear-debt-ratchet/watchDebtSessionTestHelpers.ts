// test-helpers
import { spawnSync } from "node:child_process";
import { mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { writeRunFile, type WalkState } from "../../diagramWalker/walkState.ts";
import { closePrivateTmuxSession, executeWithPrivateTmuxServer, isPrivateTmuxSessionOpen, launchPrivateTmuxSession, type PrivateTmuxServer } from "./debtTmuxTestHelpers.ts";
import { waitForDebtWalkEnd } from "./watchDebtSession.ts";

export interface RunningWatcher {
    promise: Promise<void>;
    hasReturned: boolean;
    gitRoot: string;
}

export interface WatchedWalk {
    hasReturnedWhileWalking: boolean;
    isOpenWhileWalking: boolean;
    hasReturnedAfterClose: boolean;
}

export function getSessionName(): string {
    return "debt-test-abc123";
}

function getPollMilliseconds(): number {
    return 50;
}

export function getRunFolder(gitRoot: string): string {
    return join(gitRoot, ".claude_hooks", "diagramWalker");
}

function markWatcherReturned(runningWatcher: RunningWatcher): void {
    runningWatcher.hasReturned = true;
}

export function writeFakeRunFile(gitRoot: string, walkName: string, isEnded: boolean, currentBlock: string, modifiedMilliseconds?: number): string {
    const runPath = join(getRunFolder(gitRoot), `${walkName}-run.json`);
    mkdirSync(getRunFolder(gitRoot), { recursive: true });
    const state: WalkState = { diagramPath: "/walk.mmd", currentBlock, savedValues: {}, seenLists: {}, visitCounts: {}, sessionId: "session", isEnded };
    writeRunFile(runPath, [state]);
    if (modifiedMilliseconds !== undefined)
        utimesSync(runPath, modifiedMilliseconds / 1000, modifiedMilliseconds / 1000);
    if (isEnded)
        writeFakeStopFile(gitRoot, walkName, currentBlock, modifiedMilliseconds);
    return runPath;
}

export function getStopPath(gitRoot: string, walkName: string): string {
    return join(getRunFolder(gitRoot), `${walkName}-stop.md`);
}

export function writeFakeStopFile(gitRoot: string, walkName: string, currentBlock: string, modifiedMilliseconds?: number): void {
    const stopPath = getStopPath(gitRoot, walkName);
    writeFileSync(stopPath, `end: complete\nblock: ${currentBlock}\nresult: ${walkName} result text\nsecond result line\n`);
    if (modifiedMilliseconds !== undefined)
        utimesSync(stopPath, modifiedMilliseconds / 1000, modifiedMilliseconds / 1000);
}

export function launchWatcher(server: PrivateTmuxServer): RunningWatcher {
    const gitRoot = join(server.folder, "repo");
    // findProjectRoot asks git, so the folder is a real repo
    spawnSync("git", ["init", "-q", gitRoot]);
    const promise = waitForDebtWalkEnd(getSessionName(), gitRoot, { pollMilliseconds: getPollMilliseconds(), socketPath: server.socketPath });
    const runningWatcher: RunningWatcher = { promise, hasReturned: false, gitRoot };
    const markReturned = markWatcherReturned.bind(null, runningWatcher);
    promise.then(markReturned, markReturned);
    return runningWatcher;
}

export async function waitForPolls(pollCount: number): Promise<void> {
    await Bun.sleep(getPollMilliseconds() * pollCount);
}

function buildEndedWalkBody(blockId: string): (server: PrivateTmuxServer) => Promise<boolean> {
    return async function executeEndedWalk(server: PrivateTmuxServer): Promise<boolean> {
        launchPrivateTmuxSession(server, getSessionName());
        const watcher = launchWatcher(server);
        await waitForPolls(1);
        writeFakeRunFile(watcher.gitRoot, "walk-a", true, blockId);
        await watcher.promise;
        return isPrivateTmuxSessionOpen(server, getSessionName());
    };
}

export async function executeWatcherOnEndedWalk(blockId: string): Promise<boolean> {
    return executeWithPrivateTmuxServer(buildEndedWalkBody(blockId));
}

async function executeRunningWalk(server: PrivateTmuxServer): Promise<WatchedWalk> {
    launchPrivateTmuxSession(server, getSessionName());
    const watcher = launchWatcher(server);
    await waitForPolls(1);
    writeFakeRunFile(watcher.gitRoot, "walk-a", false, "B_FIX_DEBT");
    await waitForPolls(6);
    const hasReturnedWhileWalking = watcher.hasReturned;
    const isOpenWhileWalking = isPrivateTmuxSessionOpen(server, getSessionName());
    closePrivateTmuxSession(server, getSessionName());
    await watcher.promise;
    return { hasReturnedWhileWalking, isOpenWhileWalking, hasReturnedAfterClose: watcher.hasReturned };
}

export async function executeWatcherOnRunningWalk(): Promise<WatchedWalk> {
    return executeWithPrivateTmuxServer(executeRunningWalk);
}

async function executeNoRunFile(server: PrivateTmuxServer): Promise<WatchedWalk> {
    launchPrivateTmuxSession(server, getSessionName());
    const watcher = launchWatcher(server);
    await waitForPolls(6);
    const hasReturnedWhileWalking = watcher.hasReturned;
    const isOpenWhileWalking = isPrivateTmuxSessionOpen(server, getSessionName());
    closePrivateTmuxSession(server, getSessionName());
    await watcher.promise;
    return { hasReturnedWhileWalking, isOpenWhileWalking, hasReturnedAfterClose: watcher.hasReturned };
}

export async function executeWatcherWithNoRunFile(): Promise<WatchedWalk> {
    return executeWithPrivateTmuxServer(executeNoRunFile);
}

