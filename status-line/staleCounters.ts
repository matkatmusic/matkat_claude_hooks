// Removes old session state files, with a lock so only one chat cleans at a time.

import { readdir } from "node:fs/promises";
import { closeSync, openSync, rmSync, statSync } from "node:fs";

export async function removeStaleCounters(now: number, keepDays: number, dir: string, names?: string[]): Promise<void> {
    const cutoff = now - keepDays * 86400;
    for (const name of names ?? await readdir(dir)) {
        // const isNotJson = !name.endsWith(".json");
        // if (isNotJson)
        //     continue;
        const isCleanable = name.endsWith(".json") || name.endsWith("-committed-task-check.txt");
        if (!isCleanable)
            continue;
        const path = `${dir}/${name}`;
        const stats = statSync(path, { throwIfNoEntry: false });
        if (stats === undefined)
            continue;
        if (stats.mtimeMs / 1000 < cutoff)
            rmSync(path, { force: true });
    }
}

function getCleanupLockFileName(): string {
    return "stale-cleanup.lock";
}

function getStaleLockAgeSeconds(): number {
    return 60;
}

function removeLockLeftOverFromCrashedChat(lockPath: string, now: number): void {
    const lockStats = statSync(lockPath, { throwIfNoEntry: false });
    if (lockStats === undefined)
        return;
    const lockAgeSeconds = now - lockStats.mtimeMs / 1000;
    const isLeftOverFromCrashedChat = lockAgeSeconds > getStaleLockAgeSeconds();
    if (isLeftOverFromCrashedChat)
        rmSync(lockPath, { force: true });
}

function openLockFileIfFree(lockPath: string): number | undefined {
    try {
        return openSync(lockPath, "wx");
    }
    catch (error) {
        const isLockAlreadyHeld = (error as NodeJS.ErrnoException).code === "EEXIST";
        if (isLockAlreadyHeld)
            return undefined;
        throw error;
    }
}

export async function removeStaleCountersUnderLock(now: number, keepDays: number, dir: string): Promise<void> {
    const lockPath = `${dir}/${getCleanupLockFileName()}`;
    removeLockLeftOverFromCrashedChat(lockPath, now);
    const lockDescriptor = openLockFileIfFree(lockPath);
    if (lockDescriptor === undefined)
        return;
    try {
        await removeStaleCounters(now, keepDays, dir);
    }
    finally {
        closeSync(lockDescriptor);
        rmSync(lockPath, { force: true });
    }
}
