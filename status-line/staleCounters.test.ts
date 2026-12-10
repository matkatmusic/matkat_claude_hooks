#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";

async function loadStaleCounters() {
    return await import("./staleCounters.ts");
}

async function assertVanishedFileDoesNotStopCleanup(): Promise<void> {
    const { removeStaleCounters } = await loadStaleCounters();
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-stale-`);
    const longAgo = new Date(1000 * 1000);
    writeFileSync(`${stateDir}/stale-before.json`, "{}");
    writeFileSync(`${stateDir}/stale-after.json`, "{}");
    utimesSync(`${stateDir}/stale-before.json`, longAgo, longAgo);
    utimesSync(`${stateDir}/stale-after.json`, longAgo, longAgo);
    // vanished.json is in the listing but another chat already deleted it
    const listing = ["stale-before.json", "vanished.json", "stale-after.json"];
    await removeStaleCounters(Math.floor(Date.now() / 1000), 14, stateDir, listing);
    const remaining = readdirSync(stateDir);
    rmSync(stateDir, { recursive: true, force: true });
    assert.deepEqual(remaining, []);
}

async function assertCleanupIsSkippedWhenFreshLockFileExists(): Promise<void> {
    const { removeStaleCountersUnderLock } = await loadStaleCounters();
    // Step 1: make a state folder with an old counter file and a lock file made just now.
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-lock-`);
    const longAgo = new Date(1000 * 1000);
    writeFileSync(`${stateDir}/old-counter.json`, "{}");
    utimesSync(`${stateDir}/old-counter.json`, longAgo, longAgo);
    writeFileSync(`${stateDir}/stale-cleanup.lock`, "");
    // Step 2: run the locked cleanup.
    await removeStaleCountersUnderLock(Math.floor(Date.now() / 1000), 14, stateDir);
    // Step 3: the old counter file is still there, because another chat holds the lock.
    const oldCounterStillExists = existsSync(`${stateDir}/old-counter.json`);
    rmSync(stateDir, { recursive: true, force: true });
    assert.equal(oldCounterStillExists, true);
}

async function assertCleanupRunsWhenLockFileIsOlderThanLockAge(): Promise<void> {
    const { removeStaleCountersUnderLock } = await loadStaleCounters();
    // Step 1: make a state folder with an old counter file and a lock file 120 seconds old.
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-lock-`);
    const longAgo = new Date(1000 * 1000);
    const twoMinutesAgo = new Date(Date.now() - 120 * 1000);
    writeFileSync(`${stateDir}/old-counter.json`, "{}");
    utimesSync(`${stateDir}/old-counter.json`, longAgo, longAgo);
    writeFileSync(`${stateDir}/stale-cleanup.lock`, "");
    utimesSync(`${stateDir}/stale-cleanup.lock`, twoMinutesAgo, twoMinutesAgo);
    // Step 2: run the locked cleanup.
    await removeStaleCountersUnderLock(Math.floor(Date.now() / 1000), 14, stateDir);
    // Step 3: the old counter file is gone, because the old lock came from a crashed chat.
    const oldCounterStillExists = existsSync(`${stateDir}/old-counter.json`);
    rmSync(stateDir, { recursive: true, force: true });
    assert.equal(oldCounterStillExists, false);
}

async function assertLockFileIsGoneAfterCleanupWithNoPriorLock(): Promise<void> {
    const { removeStaleCountersUnderLock } = await loadStaleCounters();
    // Step 1: make a state folder with an old counter file and no lock file.
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-lock-`);
    const longAgo = new Date(1000 * 1000);
    writeFileSync(`${stateDir}/old-counter.json`, "{}");
    utimesSync(`${stateDir}/old-counter.json`, longAgo, longAgo);
    // Step 2: run the locked cleanup.
    await removeStaleCountersUnderLock(Math.floor(Date.now() / 1000), 14, stateDir);
    // Step 3: the old counter file is gone and the lock file is gone.
    const remaining = readdirSync(stateDir);
    rmSync(stateDir, { recursive: true, force: true });
    assert.deepEqual(remaining, []);
}

function main(): void {
    test("a file that vanishes after the folder listing does not stop the cleanup", assertVanishedFileDoesNotStopCleanup);
    test("test_cleanup_is_skipped_when_a_fresh_lock_file_exists", assertCleanupIsSkippedWhenFreshLockFileExists);
    test("test_cleanup_runs_when_the_lock_file_is_older_than_the_lock_age", assertCleanupRunsWhenLockFileIsOlderThanLockAge);
    test("test_lock_file_is_gone_after_a_cleanup_with_no_prior_lock", assertLockFileIsGoneAfterCleanupWithNoPriorLock);
}

if (import.meta.main) {
    main();
}
