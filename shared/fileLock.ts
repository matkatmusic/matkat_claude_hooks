import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { waitOrTakeOverExistingLock } from "./fileLockTakeover.ts";
// A lock folder beside a file, moved here from claude-tmux/teamSession/teamFile.ts. The folder of the file must exist.

function getLockGiveUpSeconds(): number {
    return 60;
}

function createLockFolderWithPid(lockPath: string): boolean {
    const mkdirResult = spawnSync("mkdir", [lockPath]);
    const madeLockFolder = mkdirResult.status === 0;
    if (madeLockFolder)
        writeFileSync(`${lockPath}/pid`, String(process.pid));
    return madeLockFolder;
}

export function createTeamFileLock(teamFilePath: string): void {
    const lockPath = `${teamFilePath}.lock`;
    const startedAt = Date.now();
    while (Date.now() - startedAt < getLockGiveUpSeconds() * 1000) {
        const hasLock = createLockFolderWithPid(lockPath);
        if (hasLock)
            return;
        waitOrTakeOverExistingLock(lockPath);
    }
    throw new Error(`team file is locked: ${teamFilePath}`);
}

export function removeTeamFileLock(teamFilePath: string): void {
    rmSync(`${teamFilePath}.lock`, { recursive: true });
}
