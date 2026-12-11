// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname } from "node:path";
import { tmpdir } from "node:os";
import { getSessionStatePath, readSessionState, updateSessionState, writeSessionState } from "./sessionState.ts";
import { getStateDir, getWritesPerWriter, markPonytailUltraInvoked, spawnWriter } from "./sessionStateTestHelpers.ts";

test("test_two_writers_at_the_same_time_lose_no_change", async () => {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    const path = `${home}/state/raced-session.json`;
    const exitCodes = await Promise.all([spawnWriter(path, "first"), spawnWriter(path, "second")]);
    assert.deepEqual(exitCodes, [0, 0]);
    assert.equal(readSessionState(path).editedFiles?.length, 2 * getWritesPerWriter());
    rmSync(home, { recursive: true, force: true });
});

test("test_lock_of_a_dead_process_is_taken_over_without_waiting_for_the_stale_time", () => {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    const path = `${home}/dead-owner-session.json`;
    const deadPid = spawnSync("true").pid;
    mkdirSync(`${path}.lock`);
    writeFileSync(`${path}.lock/pid`, String(deadPid));
    const startedAt = Date.now();
    updateSessionState(path, markPonytailUltraInvoked);
    assert.ok(Date.now() - startedAt < 10000);
    assert.deepEqual(readSessionState(path), { ponytailUltraInvoked: true });
    assert.equal(existsSync(`${path}.lock`), false);
    rmSync(home, { recursive: true, force: true });
});

test("test_update_in_a_missing_state_folder_writes_without_waiting", () => {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    const path = `${home}/not-made-yet/new-session.json`;
    const startedAt = Date.now();
    updateSessionState(path, markPonytailUltraInvoked);
    assert.ok(Date.now() - startedAt < 10000);
    assert.deepEqual(readSessionState(path), { ponytailUltraInvoked: true });
    rmSync(home, { recursive: true, force: true });
});

test("getSessionStatePath strips a transcript path's .jsonl extension", () => {
    const stateDir = getStateDir();
    assert.equal(getSessionStatePath("/some/dir/abc-123.jsonl", stateDir), `${stateDir}/abc-123.json`);
});

test("getSessionStatePath accepts a bare session id", () => {
    const stateDir = getStateDir();
    assert.equal(getSessionStatePath("abc-123", stateDir), `${stateDir}/abc-123.json`);
});

test("getSessionStatePath throws when the state folder is undefined", () => {
    const missingStateDir = undefined as unknown as string;
    function getSessionStatePathWithMissingStateDir(): string {
        return getSessionStatePath("abc-123", missingStateDir);
    }
    assert.throws(getSessionStatePathWithMissingStateDir, /state folder/);
});

test("readSessionState returns an empty object when no file exists yet", () => {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    assert.deepEqual(readSessionState(`${home}/state/no-such-session.json`), {});
    rmSync(home, { recursive: true, force: true });
});

test("writeSessionState creates the folder and the state round-trips through readSessionState", () => {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    const path = `${home}/state/some-session.json`;
    writeSessionState(path, { ponytailUltraInvoked: true });
    assert.deepEqual(readSessionState(path), { ponytailUltraInvoked: true });
    rmSync(home, { recursive: true, force: true });
});

test("writeSessionState leaves only the final json file behind, no leftover tmp file", () => {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    const path = `${home}/state/atomic-session.json`;
    writeSessionState(path, { ponytailUltraInvoked: true });
    assert.deepEqual(readdirSync(dirname(path)), ["atomic-session.json"]);
    assert.deepEqual(readSessionState(path), { ponytailUltraInvoked: true });
    rmSync(home, { recursive: true, force: true });
});
