import { spawnSync } from "node:child_process";
import { rmSync, statSync, writeFileSync, type Stats } from "node:fs";
// A lock folder beside a file, moved here from claude-tmux/teamSession/teamFile.ts. The folder of the file must exist.

function getLockStaleSeconds(): number {
    return 30;
}

function getLockGiveUpSeconds(): number {
    return 60;
}

function getLockRetrySeconds(): number {
    return 0.2;
}

function waitSeconds(seconds: number): void {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000);
}

function isOlderThanStaleSeconds(modifiedAtMilliseconds: number): boolean {
    const ageSeconds = (Date.now() - modifiedAtMilliseconds) / 1000;
    return ageSeconds > getLockStaleSeconds();
}

function createLockFolderWithPid(lockPath: string): boolean {
    const mkdirResult = spawnSync("mkdir", [lockPath]);
    const madeLockFolder = mkdirResult.status === 0;
    if (madeLockFolder)
        writeFileSync(`${lockPath}/pid`, String(process.pid));
    return madeLockFolder;
}

// An empty string means the lock has no owner that is known to be dead.
function findDeadOwnerPidText(pidPath: string): string {
    // cat fails when no pid file exists yet or the lock is gone
    const ownerPidResult = spawnSync("cat", [pidPath], { encoding: "utf8" });
    if (ownerPidResult.status !== 0)
        return "";
    const ownerPidText = ownerPidResult.stdout;
    if (ownerPidText === "")
        return "";
    const ownerCheckResult = spawnSync("kill", ["-0", ownerPidText]);
    if (ownerCheckResult.status === 0)
        return "";
    return ownerPidText;
}

function waitOrRemoveStaleTakeover(takeoverPath: string): void {
    // a waiter that died mid-takeover leaves its takeover folder: remove an old one
    const takeoverStat = statSync(takeoverPath, { throwIfNoEntry: false });
    const hasTakeoverFolder = takeoverStat !== undefined;
    if (hasTakeoverFolder) {
        const isTakeoverStale = isOlderThanStaleSeconds(takeoverStat.mtimeMs);
        if (isTakeoverStale) {
            rmSync(takeoverPath, { recursive: true, force: true });
            return;
        }
    }
    waitSeconds(getLockRetrySeconds());
}

function createTakeoverFolderOrWait(takeoverPath: string): boolean {
    // only the waiter that makes the takeover folder may remove this lock
    const takeoverResult = spawnSync("mkdir", [takeoverPath]);
    const madeTakeoverFolder = takeoverResult.status === 0;
    if (!madeTakeoverFolder)
        waitOrRemoveStaleTakeover(takeoverPath);
    return madeTakeoverFolder;
}

function isPidFileOwnedBy(pidPath: string, ownerPidText: string): boolean {
    const ownerRecheckResult = spawnSync("cat", [pidPath], { encoding: "utf8" });
    if (ownerRecheckResult.status !== 0)
        return false;
    return ownerRecheckResult.stdout === ownerPidText;
}

function removeLockOfDeadOwner(lockPath: string, ownerPidText: string): void {
    const takeoverPath = `${lockPath}/takeover`;
    const hasTakeover = createTakeoverFolderOrWait(takeoverPath);
    if (!hasTakeover)
        return;
    const isSameOwner = isPidFileOwnedBy(`${lockPath}/pid`, ownerPidText);
    if (isSameOwner) {
        rmSync(lockPath, { recursive: true });
        return;
    }
    // a new owner took the lock: leave it
    rmSync(takeoverPath, { recursive: true, force: true });
}

function removeLockWhenOwnerDead(lockPath: string): boolean {
    const deadOwnerPidText = findDeadOwnerPidText(`${lockPath}/pid`);
    const hasDeadOwner = deadOwnerPidText !== "";
    if (hasDeadOwner)
        removeLockOfDeadOwner(lockPath, deadOwnerPidText);
    return hasDeadOwner;
}

function isSameLockFolder(lockPath: string, lockStat: Stats): boolean {
    const lockRecheckStat = statSync(lockPath, { throwIfNoEntry: false });
    if (lockRecheckStat === undefined)
        return false;
    if (lockRecheckStat.ino !== lockStat.ino)
        return false;
    return lockRecheckStat.birthtimeMs === lockStat.birthtimeMs;
}

function removeStaleLock(lockPath: string, lockStat: Stats): void {
    const takeoverPath = `${lockPath}/takeover`;
    const hasTakeover = createTakeoverFolderOrWait(takeoverPath);
    if (!hasTakeover)
        return;
    // making the takeover folder renews the lock mtime, so check that it is still the same folder
    const isSameFolder = isSameLockFolder(lockPath, lockStat);
    if (isSameFolder) {
        rmSync(lockPath, { recursive: true });
        return;
    }
    rmSync(takeoverPath, { recursive: true, force: true });
}

// A missing lock means the other writer removed it between mkdir and stat.
function waitOrTakeOverExistingLock(lockPath: string): void {
    const lockStat = statSync(lockPath, { throwIfNoEntry: false });
    if (lockStat === undefined)
        return;
    const wasOwnerDead = removeLockWhenOwnerDead(lockPath);
    if (wasOwnerDead)
        return;
    const isLockStale = isOlderThanStaleSeconds(lockStat.mtimeMs);
    if (isLockStale) {
        removeStaleLock(lockPath, lockStat);
        return;
    }
    waitSeconds(getLockRetrySeconds());
}

export function lockTeamFile(teamFilePath: string): void {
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

export function unlockTeamFile(teamFilePath: string): void {
    rmSync(`${teamFilePath}.lock`, { recursive: true });
}
