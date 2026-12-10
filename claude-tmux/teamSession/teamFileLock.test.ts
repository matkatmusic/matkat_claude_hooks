import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTeamFileLock, removeTeamFileLock } from "./teamFile.ts";

function createTeamFilePath(): string {
    return join(mkdtempSync(join(tmpdir(), "team-")), "t.json");
}

function spawnLockingChild(teamFilePath: string): ChildProcess {
    const childCode = `const { createTeamFileLock } = await import(${JSON.stringify(new URL("./teamFile.ts", import.meta.url).href)}); createTeamFileLock(${JSON.stringify(teamFilePath)});`;
    return spawn(process.execPath, ["--input-type=module", "-e", childCode], { stdio: "inherit" });
}

function waitOneSecond(): Promise<unknown> {
    return new Promise((resolve) => setTimeout(resolve, 1000));
}

function createDeadOwnerLockWithTakeover(): { teamFilePath: string; deadProcessId: string } {
    const deadProcessId = spawnSync("sh", ["-c", "echo $$"]).stdout.toString().trim();
    const teamFilePath = createTeamFilePath();
    mkdirSync(`${teamFilePath}.lock/takeover`, { recursive: true });
    writeFileSync(`${teamFilePath}.lock/pid`, deadProcessId);
    return { teamFilePath, deadProcessId };
}

async function stopChildAndWaitForExit(child: ChildProcess): Promise<void> {
    const childExit = once(child, "exit");
    child.kill();
    await childExit;
}

function assertLockIsTakenAtOnceAfterTakeoverIsRemoved(teamFilePath: string): void {
    rmSync(`${teamFilePath}.lock/takeover`, { recursive: true });
    const startedAt = Date.now();
    createTeamFileLock(teamFilePath);
    assert.ok(Date.now() - startedAt < 2000);
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(process.pid));
}

async function assert_createTeamFileLock_does_not_remove_a_lock_that_a_live_process_took_over() {
    // Scenario: a dead owner's lock has a takeover folder, so another waiter removes it.  Step: make that lock folder.
    const { teamFilePath, deadProcessId } = createDeadOwnerLockWithTakeover();
    // Lock in a second process. Wait 1 second. Check that it still waits and the lock is unchanged.
    const child = spawnLockingChild(teamFilePath);
    await waitOneSecond();
    const childStillWaiting = child.exitCode === null;
    // a child that still runs can make the takeover folder again after the removal below
    await stopChildAndWaitForExit(child);
    assert.equal(childStillWaiting, true);
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), deadProcessId);
    // Remove the takeover folder. Check that a lock call takes the lock at once.
    assertLockIsTakenAtOnceAfterTakeoverIsRemoved(teamFilePath);
}
test("test_createTeamFileLock_does_not_remove_a_lock_that_a_live_process_took_over", assert_createTeamFileLock_does_not_remove_a_lock_that_a_live_process_took_over);

async function assert_createTeamFileLock_waits_while_its_owner_process_is_alive() {
    // Scenario: a fresh lock folder names a live owner.  Steps: start a sleeping child, make the lock folder.
    const sleeper = spawn("sleep", ["5"]);
    const teamFilePath = createTeamFilePath();
    mkdirSync(`${teamFilePath}.lock`);
    writeFileSync(`${teamFilePath}.lock/pid`, String(sleeper.pid));
    // Lock in a second process. Wait 1 second. Check it has not ended and the pid file is unchanged.
    const child = spawnLockingChild(teamFilePath);
    await waitOneSecond();
    const childStillWaiting = child.exitCode === null;
    child.kill();
    sleeper.kill();
    assert.equal(childStillWaiting, true);
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(sleeper.pid));
}
test("test_createTeamFileLock_waits_while_its_owner_process_is_alive", assert_createTeamFileLock_waits_while_its_owner_process_is_alive);

// weak test (2): passes even when the lock never blocks

async function assert_createTeamFileLock_takes_the_lock_after_the_holder_unlocks() {
    // Scenario: a second process asks for a lock that this process holds.  Step 1: lock the team file here.
    const teamFilePath = createTeamFilePath();
    createTeamFileLock(teamFilePath);
    // Step 2: start a second process that says "ready" and then locks. Wait until it says "ready".
    const childCode = `const { createTeamFileLock } = await import(${JSON.stringify(new URL("./teamFile.ts", import.meta.url).href)}); console.log("ready"); createTeamFileLock(${JSON.stringify(teamFilePath)});`;
    const child = spawn(process.execPath, ["--input-type=module", "-e", childCode], { stdio: ["ignore", "pipe", "inherit"] });
    const childExit = once(child, "exit");
    await once(child.stdout, "data");
    // Step 3: wait 1 second. Check that the second process still waits.
    await waitOneSecond();
    assert.equal(child.exitCode, null);
    // Step 4: unlock here. Check that the second process ends without an error.
    removeTeamFileLock(teamFilePath);
    const [exitCode] = await childExit;
    assert.equal(exitCode, 0);
    // Step 5: check that the second process took the lock.
    assert.equal(readFileSync(`${teamFilePath}.lock/pid`, "utf8"), String(child.pid));
    removeTeamFileLock(teamFilePath);
}
test("test_createTeamFileLock_takes_the_lock_after_the_holder_unlocks", assert_createTeamFileLock_takes_the_lock_after_the_holder_unlocks);
