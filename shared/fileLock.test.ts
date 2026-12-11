import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { createTeamFileLock, removeTeamFileLock } from "./fileLock.ts";
import { createTeamFilePath } from "./fileLockTestHelpers.ts";

test("createTeamFileLock creates a lock folder beside the file", () => {
    // Make a team file path in an empty folder.
    const teamFilePath = createTeamFilePath();
    // Lock the team file.
    createTeamFileLock(teamFilePath);
    // The lock folder exists next to the team file.
    assert.equal(existsSync(`${teamFilePath}.lock`), true);
});

test("createTeamFileLock writes its own process id to the pid file", () => {
    // Make a team file path in an empty folder.
    const teamFilePath = createTeamFilePath();
    // Lock the team file.
    createTeamFileLock(teamFilePath);
    // The pid file holds the id of this process.
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
});

test("removeTeamFileLock removes the lock folder", () => {
    // Lock a team file.
    const teamFilePath = createTeamFilePath();
    createTeamFileLock(teamFilePath);
    // Unlock the team file.
    removeTeamFileLock(teamFilePath);
    // The lock folder is gone.
    assert.equal(existsSync(`${teamFilePath}.lock`), false);
});

test("removeTeamFileLock throws when no lock exists", () => {
    // Make a team file path that has no lock folder.
    const teamFilePath = createTeamFilePath();
    // Unlock the team file: it throws because there is nothing to remove.
    function removeTeamFileLockWithoutLock(): void {
        removeTeamFileLock(teamFilePath);
    }
    assert.throws(removeTeamFileLockWithoutLock, { code: "ENOENT" });
});

test("createTeamFileLock locks again after an unlock", () => {
    // Lock a team file, then unlock it.
    const teamFilePath = createTeamFilePath();
    createTeamFileLock(teamFilePath);
    removeTeamFileLock(teamFilePath);
    // Lock the team file a second time.
    createTeamFileLock(teamFilePath);
    // The lock folder exists again.
    assert.equal(existsSync(`${teamFilePath}.lock`), true);
});
