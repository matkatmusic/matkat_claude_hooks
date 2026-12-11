import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { createTeamFileLock } from "./fileLock.ts";
import { createTeamFilePath, findDeadProcessId } from "./fileLockTakeoverTestHelpers.ts";

test("createTeamFileLock takes the lock from a dead owner", () => {
    // Make a lock folder whose pid file names a process that has already ended.
    const teamFilePath = createTeamFilePath();
    mkdirSync(`${teamFilePath}.lock`);
    writeFileSync(`${teamFilePath}.lock/pid`, String(findDeadProcessId()));
    // Lock the team file.
    createTeamFileLock(teamFilePath);
    // The pid file now holds the id of this process.
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
});

test("createTeamFileLock takes a stale lock that has no pid file", () => {
    // Make a lock folder with no pid file and a modified time 100 seconds ago.
    const teamFilePath = createTeamFilePath();
    mkdirSync(`${teamFilePath}.lock`);
    const hundredSecondsAgo = Date.now() / 1000 - 100;
    utimesSync(`${teamFilePath}.lock`, hundredSecondsAgo, hundredSecondsAgo);
    // Lock the team file.
    createTeamFileLock(teamFilePath);
    // The pid file now holds the id of this process.
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
});

test("createTeamFileLock leaves no takeover folder after it takes a lock", () => {
    // Make a lock folder whose pid file names a process that has already ended.
    const teamFilePath = createTeamFilePath();
    mkdirSync(`${teamFilePath}.lock`);
    writeFileSync(`${teamFilePath}.lock/pid`, String(findDeadProcessId()));
    // Lock the team file.
    createTeamFileLock(teamFilePath);
    // The new lock folder holds no takeover folder.
    assert.equal(existsSync(`${teamFilePath}.lock/takeover`), false);
});
