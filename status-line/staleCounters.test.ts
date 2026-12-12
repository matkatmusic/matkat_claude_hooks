#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";

test("a file that vanishes after the folder listing does not stop the cleanup", async () => {
    const { removeStaleCounters } = await import("./staleCounters.ts");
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
});

test("test_old_commit_list_file_is_removed", async () => {
    const { removeStaleCounters } = await import("./staleCounters.ts");
    // Step 1: make a state folder with a commit list file that is 1000 seconds past 1970.
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-list-`);
    const longAgo = new Date(1000 * 1000);
    writeFileSync(`${stateDir}/abc-committed-task-check.txt`, "list");
    utimesSync(`${stateDir}/abc-committed-task-check.txt`, longAgo, longAgo);
    // Step 2: run the cleanup, then the old list file is gone.
    await removeStaleCounters(Math.floor(Date.now() / 1000), 14, stateDir);
    const remaining = readdirSync(stateDir);
    rmSync(stateDir, { recursive: true, force: true });
    assert.deepEqual(remaining, []);
});

test("test_new_commit_list_file_stays", async () => {
    const { removeStaleCounters } = await import("./staleCounters.ts");
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-list-`);
    writeFileSync(`${stateDir}/abc-committed-task-check.txt`, "list");
    await removeStaleCounters(Math.floor(Date.now() / 1000), 14, stateDir);
    const remaining = readdirSync(stateDir);
    rmSync(stateDir, { recursive: true, force: true });
    assert.deepEqual(remaining, ["abc-committed-task-check.txt"]);
});

test("test_old_other_txt_file_stays", async () => {
    const { removeStaleCounters } = await import("./staleCounters.ts");
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-list-`);
    const longAgo = new Date(1000 * 1000);
    writeFileSync(`${stateDir}/notes.txt`, "notes");
    utimesSync(`${stateDir}/notes.txt`, longAgo, longAgo);
    await removeStaleCounters(Math.floor(Date.now() / 1000), 14, stateDir);
    const remaining = readdirSync(stateDir);
    rmSync(stateDir, { recursive: true, force: true });
    assert.deepEqual(remaining, ["notes.txt"]);
});

test("test_old_commit_list_file_is_removed_when_the_state_file_of_its_chat_is_new", async () => {
    const { removeStaleCounters } = await import("./staleCounters.ts");
    // The age rule uses the own modification time of each file, not the state file of the chat.
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-list-`);
    const longAgo = new Date(1000 * 1000);
    writeFileSync(`${stateDir}/abc.json`, "{}");
    writeFileSync(`${stateDir}/abc-committed-task-check.txt`, "list");
    utimesSync(`${stateDir}/abc-committed-task-check.txt`, longAgo, longAgo);
    await removeStaleCounters(Math.floor(Date.now() / 1000), 14, stateDir);
    const remaining = readdirSync(stateDir);
    rmSync(stateDir, { recursive: true, force: true });
    assert.deepEqual(remaining, ["abc.json"]);
});

test("test_new_commit_list_file_stays_when_the_state_file_of_its_chat_is_old", async () => {
    const { removeStaleCounters } = await import("./staleCounters.ts");
    const stateDir = mkdtempSync(`${tmpdir()}/turn-counter-list-`);
    const longAgo = new Date(1000 * 1000);
    writeFileSync(`${stateDir}/abc.json`, "{}");
    utimesSync(`${stateDir}/abc.json`, longAgo, longAgo);
    writeFileSync(`${stateDir}/abc-committed-task-check.txt`, "list");
    await removeStaleCounters(Math.floor(Date.now() / 1000), 14, stateDir);
    const remaining = readdirSync(stateDir);
    rmSync(stateDir, { recursive: true, force: true });
    assert.deepEqual(remaining, ["abc-committed-task-check.txt"]);
});

test("test_cleanup_is_skipped_when_a_fresh_lock_file_exists", async () => {
    const { removeStaleCountersUnderLock } = await import("./staleCounters.ts");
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
});

test("test_cleanup_runs_when_the_lock_file_is_older_than_the_lock_age", async () => {
    const { removeStaleCountersUnderLock } = await import("./staleCounters.ts");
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
});

test("test_lock_file_is_gone_after_a_cleanup_with_no_prior_lock", async () => {
    const { removeStaleCountersUnderLock } = await import("./staleCounters.ts");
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
});
