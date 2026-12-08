import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSampleTeam } from "./teamTestHelpers.ts";
import {
    buildTeamFilePath,
    findChatWithStatus,
    // fillTemplate,
    // hasOpenDialog, isChatBusy, isInputBoxEmpty,
    readTeamFile,
    writeTeamFile,
    lockTeamFile,
    unlockTeamFile,
    // inputBoxHoldsMessage,
    // listHandoffFiles, findNewHandoffFile,
    // hasBackgroundWorkDialog,
} from "./teamFile.ts";

function assertBuildTeamFilePathEncodesTeamName() {
    // Scenario: the team name becomes a safe file name.  Step: build the path for "feature X/1". Check the path.
    assert.equal(buildTeamFilePath("/s", "feature X/1"), "/s/claude-tmux-team/feature%20X%2F1.json");
}
test("test_buildTeamFilePath_encodes_team_name", assertBuildTeamFilePathEncodesTeamName);

function assertFindChatWithStatusReturnsMatchingChat() {
    // Scenario: job and status both match.  Step: look for the active planner. Check that the planner chat comes back.
    assert.equal(findChatWithStatus(buildSampleTeam(), "planner", "active")?.chatName, "feature X planner 1");
}
test("test_findChatWithStatus_returns_matching_chat", assertFindChatWithStatusReturnsMatchingChat);

function assertFindChatWithStatusReturnsUndefinedForOtherStatus() {
    // Scenario: the job matches but the status does not.  Step: look for the starting planner. Check for undefined.
    assert.equal(findChatWithStatus(buildSampleTeam(), "planner", "starting"), undefined);
}
test("test_findChatWithStatus_returns_undefined_for_other_status", assertFindChatWithStatusReturnsUndefinedForOtherStatus);

function assertWriteTeamFileThenReadTeamFileRoundTrips() {
    // Scenario: a team written to disk comes back equal.  Steps: write into a new folder. Read it. Compare.
    const teamFilePath = join(mkdtempSync(join(tmpdir(), "team-")), "sub", "t.json");
    writeTeamFile(teamFilePath, buildSampleTeam());
    assert.deepEqual(readTeamFile(teamFilePath), buildSampleTeam());
}
test("test_writeTeamFile_then_readTeamFile_round_trips", assertWriteTeamFileThenReadTeamFileRoundTrips);

function readMissingTeamFile() {
    readTeamFile(join(tmpdir(), "no-such-team-file.json"));
}

function assertReadTeamFileThrowsWhenFileMissing() {
    // Scenario: no team file.  Step: read a path that does not exist. Check that it throws.
    assert.throws(readMissingTeamFile);
}
test("test_readTeamFile_throws_when_file_missing", assertReadTeamFileThrowsWhenFileMissing);

function assertUnlockTeamFileRemovesLockFolder() {
    // Scenario: unlock removes the lock folder.  Steps: lock. Check the folder exists. Unlock. Check the folder is gone.
    const teamFilePath = join(mkdtempSync(join(tmpdir(), "team-")), "t.json");
    lockTeamFile(teamFilePath);
    assert.equal(existsSync(`${teamFilePath}.lock`), true);
    unlockTeamFile(teamFilePath);
    assert.equal(existsSync(`${teamFilePath}.lock`), false);
}
test("test_unlockTeamFile_removes_lock_folder", assertUnlockTeamFileRemovesLockFolder);

function assertLockTeamFileTakesStaleLock() {
    // Scenario: a 60 second old lock folder is left over from a failed script.  Steps: age the folder. Lock. Check the return.
    const teamFilePath = join(mkdtempSync(join(tmpdir(), "team-")), "t.json");
    mkdirSync(`${teamFilePath}.lock`);
    const oldSeconds = Date.now() / 1000 - 60;
    utimesSync(`${teamFilePath}.lock`, oldSeconds, oldSeconds);
    lockTeamFile(teamFilePath);
    assert.equal(existsSync(`${teamFilePath}.lock`), true);
}
test("test_lockTeamFile_takes_stale_lock", assertLockTeamFileTakesStaleLock);

function assertLockTeamFileTakesLockAtOnceWhenOwnerProcessIsDead() {
    // Scenario: a fresh lock folder names an owner process that has ended.  Step: run a short child, keep its process id.
    const deadProcessId = spawnSync("sh", ["-c", "echo $$"]).stdout.toString().trim();
    // Make the lock folder with a pid file that holds the dead process id.
    const teamFilePath = join(mkdtempSync(join(tmpdir(), "team-")), "t.json");
    mkdirSync(`${teamFilePath}.lock`);
    writeFileSync(`${teamFilePath}.lock/pid`, deadProcessId);
    // Lock and measure the time.
    const startedAt = Date.now();
    lockTeamFile(teamFilePath);
    // Check that the call returned in under 2 seconds and the pid file holds this process id.
    assert.ok(Date.now() - startedAt < 2000);
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
    // Unlock. Check the lock folder is gone.
    unlockTeamFile(teamFilePath);
    assert.equal(existsSync(`${teamFilePath}.lock`), false);
}
test("test_lockTeamFile_takes_a_lock_at_once_when_its_owner_process_is_dead", assertLockTeamFileTakesLockAtOnceWhenOwnerProcessIsDead);

function assertLockTeamFileRemovesTakeoverFolderLeftByDeadWaiter() {
    // Scenario: a waiter died after it made the takeover folder, so the folder stays.  Step: run a short child, keep its process id.
    const deadProcessId = spawnSync("sh", ["-c", "echo $$"]).stdout.toString().trim();
    // Make the lock folder with a pid file that holds the dead process id.
    const teamFilePath = join(mkdtempSync(join(tmpdir(), "team-")), "t.json");
    mkdirSync(`${teamFilePath}.lock`);
    writeFileSync(`${teamFilePath}.lock/pid`, deadProcessId);
    // Make the takeover folder and set its time stamp to 60 seconds ago.
    mkdirSync(`${teamFilePath}.lock/takeover`);
    const oldSeconds = Date.now() / 1000 - 60;
    utimesSync(`${teamFilePath}.lock/takeover`, oldSeconds, oldSeconds);
    // Lock and measure the time.
    const startedAt = Date.now();
    lockTeamFile(teamFilePath);
    // Check that the call returned in under 2 seconds and the pid file holds this process id.
    assert.ok(Date.now() - startedAt < 2000);
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
    // Unlock.
    unlockTeamFile(teamFilePath);
}
test("test_lockTeamFile_removes_a_takeover_folder_left_by_a_dead_waiter", assertLockTeamFileRemovesTakeoverFolderLeftByDeadWaiter);
