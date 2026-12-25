// test-helpers
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { closePrivateTmuxSession, executeWithPrivateTmuxServer, isPrivateTmuxSessionOpen, launchPrivateTmuxSession, type PrivateTmuxServer } from "./debtTmuxTestHelpers.ts";
import { getRunFolder, getSessionName, getStopPath, launchWatcher, waitForPolls, writeFakeRunFile, writeFakeStopFile, type WatchedWalk } from "./watchDebtSessionTestHelpers.ts";

export interface WatchedNewerWalk {
    hasReturnedWhileWalking: boolean;
    isOpenWhileWalking: boolean;
    isOpenAfterNewWalkEnds: boolean;
}

async function executeOldEndedRunFile(server: PrivateTmuxServer): Promise<WatchedWalk> {
    launchPrivateTmuxSession(server, getSessionName());
    writeFakeRunFile(join(server.folder, "repo"), "walk-old", true, "B_EXIT_COMPLETE", Date.now() - 60000);
    const watcher = launchWatcher(server);
    await waitForPolls(6);
    const hasReturnedWhileWalking = watcher.hasReturned;
    const isOpenWhileWalking = isPrivateTmuxSessionOpen(server, getSessionName());
    closePrivateTmuxSession(server, getSessionName());
    await watcher.promise;
    return { hasReturnedWhileWalking, isOpenWhileWalking, hasReturnedAfterClose: watcher.hasReturned };
}

export async function executeWatcherWithOldEndedRunFile(): Promise<WatchedWalk> {
    return executeWithPrivateTmuxServer(executeOldEndedRunFile);
}

function writeTwoWalks(gitRoot: string): void {
    const nowMilliseconds = Date.now();
    writeFakeRunFile(gitRoot, "walk-first", true, "B_EXIT_COMPLETE", nowMilliseconds + 1000);
    writeFakeRunFile(gitRoot, "walk-second", false, "B_FIX_DEBT", nowMilliseconds + 2000);
}

async function executeNewerWalk(server: PrivateTmuxServer): Promise<WatchedNewerWalk> {
    launchPrivateTmuxSession(server, getSessionName());
    const watcher = launchWatcher(server);
    await waitForPolls(1);
    writeTwoWalks(watcher.gitRoot);
    await waitForPolls(6);
    const hasReturnedWhileWalking = watcher.hasReturned;
    const isOpenWhileWalking = isPrivateTmuxSessionOpen(server, getSessionName());
    writeFakeRunFile(watcher.gitRoot, "walk-second", true, "B_EXIT_COMPLETE", Date.now() + 3000);
    await watcher.promise;
    return { hasReturnedWhileWalking, isOpenWhileWalking, isOpenAfterNewWalkEnds: isPrivateTmuxSessionOpen(server, getSessionName()) };
}

export async function executeWatcherWithNewerWalk(): Promise<WatchedNewerWalk> {
    return executeWithPrivateTmuxServer(executeNewerWalk);
}

export enum EndedWalkCase {
    Plain = "plain",
    SessionClosedByWalk = "sessionClosedByWalk",
    LateStopFile = "lateStopFile",
    NoStopFile = "noStopFile",
}

export interface WatchedOutput {
    output: string;
    isSessionOpen: boolean;
}

async function applyEndedWalkCase(server: PrivateTmuxServer, gitRoot: string, blockId: string, walkCase: EndedWalkCase): Promise<void> {
    if (walkCase === EndedWalkCase.SessionClosedByWalk)
        closePrivateTmuxSession(server, getSessionName());
    if (walkCase === EndedWalkCase.NoStopFile)
        rmSync(getStopPath(gitRoot, "walk-a"));
    if (walkCase === EndedWalkCase.LateStopFile) {
        rmSync(getStopPath(gitRoot, "walk-a"));
        await waitForPolls(4);
        writeFakeStopFile(gitRoot, "walk-a", blockId);
    }
}

async function executeEndedWalk(server: PrivateTmuxServer, blockId: string, walkCase: EndedWalkCase): Promise<void> {
    launchPrivateTmuxSession(server, getSessionName());
    const watcher = launchWatcher(server);
    await waitForPolls(1);
    writeFakeRunFile(watcher.gitRoot, "walk-a", true, blockId);
    await applyEndedWalkCase(server, watcher.gitRoot, blockId, walkCase);
    await watcher.promise;
}

async function executeEndedWalkOutput(blockId: string, walkCase: EndedWalkCase, server: PrivateTmuxServer): Promise<WatchedOutput> {
    const printedLines: string[] = [];
    const printLine = console.log;
    console.log = function keepLine(line: string): void {
        printedLines.push(line);
    };
    try {
        await executeEndedWalk(server, blockId, walkCase);
        return { output: printedLines.join("\n"), isSessionOpen: isPrivateTmuxSessionOpen(server, getSessionName()) };
    }
    finally {
        console.log = printLine;
    }
}

export async function executeWatcherKeepingOutput(blockId: string, walkCase: EndedWalkCase): Promise<WatchedOutput> {
    return executeWithPrivateTmuxServer(executeEndedWalkOutput.bind(null, blockId, walkCase));
}

function buildRunFileTextBody(runFileText: string): (server: PrivateTmuxServer) => Promise<void> {
    return async function executeRunFileText(server: PrivateTmuxServer): Promise<void> {
        launchPrivateTmuxSession(server, getSessionName());
        const watcher = launchWatcher(server);
        await waitForPolls(1);
        mkdirSync(getRunFolder(watcher.gitRoot), { recursive: true });
        writeFileSync(join(getRunFolder(watcher.gitRoot), "walk-a-run.json"), runFileText);
        await watcher.promise;
    };
}

export async function executeWatcherOnRunFileText(runFileText: string): Promise<void> {
    return executeWithPrivateTmuxServer(buildRunFileTextBody(runFileText));
}
