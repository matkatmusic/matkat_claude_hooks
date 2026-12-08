import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lockTeamFile } from "./fileLock.ts";

function createTeamFilePath(): string {
    const folder = mkdtempSync(`${tmpdir()}/file-lock-`);
    return join(folder, "team.json");
}

function findDeadProcessId(): number {
    const finishedChild = spawnSync("true");
    return finishedChild.pid;
}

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
