import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lockTeamFile, unlockTeamFile } from "./fileLock.ts";

function createTeamFilePath(): string {
    const folder = mkdtempSync(`${tmpdir()}/file-lock-`);
    return join(folder, "team.json");
}

function findDeadProcessId(): number {
    const finishedChild = spawnSync("true");
    return finishedChild.pid;
}

function test_lockTeamFileCreatesLockFolderBesideFile(): void {
    // Make a team file path in an empty folder.
    const teamFilePath = createTeamFilePath();
    // Lock the team file.
    lockTeamFile(teamFilePath);
    // The lock folder exists next to the team file.
    assert.equal(existsSync(`${teamFilePath}.lock`), true);
}
test("lockTeamFile creates a lock folder beside the file", test_lockTeamFileCreatesLockFolderBesideFile);

function test_lockTeamFileWritesOwnProcessIdToPidFile(): void {
    // Make a team file path in an empty folder.
    const teamFilePath = createTeamFilePath();
    // Lock the team file.
    lockTeamFile(teamFilePath);
    // The pid file holds the id of this process.
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
}
test("lockTeamFile writes its own process id to the pid file", test_lockTeamFileWritesOwnProcessIdToPidFile);

function test_lockTeamFileTakesLockFromDeadOwner(): void {
    // Make a lock folder whose pid file names a process that has already ended.
    const teamFilePath = createTeamFilePath();
    mkdirSync(`${teamFilePath}.lock`);
    writeFileSync(`${teamFilePath}.lock/pid`, String(findDeadProcessId()));
    // Lock the team file.
    lockTeamFile(teamFilePath);
    // The pid file now holds the id of this process.
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
}
test("lockTeamFile takes the lock from a dead owner", test_lockTeamFileTakesLockFromDeadOwner);

function test_lockTeamFileTakesStaleLockWithoutPidFile(): void {
    // Make a lock folder with no pid file and a modified time 100 seconds ago.
    const teamFilePath = createTeamFilePath();
    mkdirSync(`${teamFilePath}.lock`);
    const hundredSecondsAgo = Date.now() / 1000 - 100;
    utimesSync(`${teamFilePath}.lock`, hundredSecondsAgo, hundredSecondsAgo);
    // Lock the team file.
    lockTeamFile(teamFilePath);
    // The pid file now holds the id of this process.
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
}
test("lockTeamFile takes a stale lock that has no pid file", test_lockTeamFileTakesStaleLockWithoutPidFile);

function test_lockTeamFileLeavesNoTakeoverFolderAfterTakingLock(): void {
    // Make a lock folder whose pid file names a process that has already ended.
    const teamFilePath = createTeamFilePath();
    mkdirSync(`${teamFilePath}.lock`);
    writeFileSync(`${teamFilePath}.lock/pid`, String(findDeadProcessId()));
    // Lock the team file.
    lockTeamFile(teamFilePath);
    // The new lock folder holds no takeover folder.
    assert.equal(existsSync(`${teamFilePath}.lock/takeover`), false);
}
test("lockTeamFile leaves no takeover folder after it takes a lock", test_lockTeamFileLeavesNoTakeoverFolderAfterTakingLock);

function test_unlockTeamFileRemovesLockFolder(): void {
    // Lock a team file.
    const teamFilePath = createTeamFilePath();
    lockTeamFile(teamFilePath);
    // Unlock the team file.
    unlockTeamFile(teamFilePath);
    // The lock folder is gone.
    assert.equal(existsSync(`${teamFilePath}.lock`), false);
}
test("unlockTeamFile removes the lock folder", test_unlockTeamFileRemovesLockFolder);

function test_unlockTeamFileThrowsWhenNoLockExists(): void {
    // Make a team file path that has no lock folder.
    const teamFilePath = createTeamFilePath();
    // Unlock the team file: it throws because there is nothing to remove.
    assert.throws(() => unlockTeamFile(teamFilePath), { code: "ENOENT" });
}
test("unlockTeamFile throws when no lock exists", test_unlockTeamFileThrowsWhenNoLockExists);

function test_lockTeamFileLocksAgainAfterUnlock(): void {
    // Lock a team file, then unlock it.
    const teamFilePath = createTeamFilePath();
    lockTeamFile(teamFilePath);
    unlockTeamFile(teamFilePath);
    // Lock the team file a second time.
    lockTeamFile(teamFilePath);
    // The lock folder exists again.
    assert.equal(existsSync(`${teamFilePath}.lock`), true);
}
test("lockTeamFile locks again after an unlock", test_lockTeamFileLocksAgainAfterUnlock);
