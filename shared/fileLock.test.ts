import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTeamFileLock, removeTeamFileLock } from "./fileLock.ts";

function createTeamFilePath(): string {
    const folder = mkdtempSync(`${tmpdir()}/file-lock-`);
    return join(folder, "team.json");
}

function assertLockTeamFileCreatesLockFolderBesideFile(): void {
    // Make a team file path in an empty folder.
    const teamFilePath = createTeamFilePath();
    // Lock the team file.
    createTeamFileLock(teamFilePath);
    // The lock folder exists next to the team file.
    assert.equal(existsSync(`${teamFilePath}.lock`), true);
}
test("createTeamFileLock creates a lock folder beside the file", assertLockTeamFileCreatesLockFolderBesideFile);

function assertLockTeamFileWritesOwnProcessIdToPidFile(): void {
    // Make a team file path in an empty folder.
    const teamFilePath = createTeamFilePath();
    // Lock the team file.
    createTeamFileLock(teamFilePath);
    // The pid file holds the id of this process.
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
}
test("createTeamFileLock writes its own process id to the pid file", assertLockTeamFileWritesOwnProcessIdToPidFile);

function assertUncreateTeamFileLockRemovesLockFolder(): void {
    // Lock a team file.
    const teamFilePath = createTeamFilePath();
    createTeamFileLock(teamFilePath);
    // Unlock the team file.
    removeTeamFileLock(teamFilePath);
    // The lock folder is gone.
    assert.equal(existsSync(`${teamFilePath}.lock`), false);
}
test("removeTeamFileLock removes the lock folder", assertUncreateTeamFileLockRemovesLockFolder);

function assertUncreateTeamFileLockThrowsWhenNoLockExists(): void {
    // Make a team file path that has no lock folder.
    const teamFilePath = createTeamFilePath();
    // Unlock the team file: it throws because there is nothing to remove.
    function removeTeamFileLockWithoutLock(): void {
        removeTeamFileLock(teamFilePath);
    }
    assert.throws(removeTeamFileLockWithoutLock, { code: "ENOENT" });
}
test("removeTeamFileLock throws when no lock exists", assertUncreateTeamFileLockThrowsWhenNoLockExists);

function assertLockTeamFileLocksAgainAfterUnlock(): void {
    // Lock a team file, then unlock it.
    const teamFilePath = createTeamFilePath();
    createTeamFileLock(teamFilePath);
    removeTeamFileLock(teamFilePath);
    // Lock the team file a second time.
    createTeamFileLock(teamFilePath);
    // The lock folder exists again.
    assert.equal(existsSync(`${teamFilePath}.lock`), true);
}
test("createTeamFileLock locks again after an unlock", assertLockTeamFileLocksAgainAfterUnlock);
