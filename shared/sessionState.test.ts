// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { dirname } from "node:path";
import { tmpdir } from "node:os";
import { getSessionStatePath, readSessionState, updateSessionState, writeSessionState } from "./sessionState.ts";
import type { SessionState } from "./sessionState.ts";

function getStateDir(): string {
    return "/some/state/dir";
}

function getWritesPerWriter(): number {
    return 20;
}

// A writer process: adds one name at a time, pausing between its read and write.
function getWriterCode(): string {
    return `
import { updateSessionState } from "${import.meta.dirname}/sessionState.ts";
for (let i = 0; i < ${getWritesPerWriter()}; i++) {
    updateSessionState(process.env.STATE_PATH, (state) => {
        const names = state.editedFiles ?? [];
        Bun.sleepSync(10);
        state.editedFiles = [...names, process.env.WRITER_NAME + i];
    });
}
`;
}

function spawnWriter(statePath: string, writerName: string): Promise<number | null> {
    const writer = spawn("bun", ["-e", getWriterCode()], { env: { ...process.env, STATE_PATH: statePath, WRITER_NAME: writerName }, stdio: "inherit" });
    return new Promise((resolve) => writer.on("close", resolve));
}

function markPonytailUltraInvoked(state: SessionState): void {
    state.ponytailUltraInvoked = true;
}

async function assertTwoWritersAtTheSameTimeLoseNoChange(): Promise<void> {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    const path = `${home}/state/raced-session.json`;
    const exitCodes = await Promise.all([spawnWriter(path, "first"), spawnWriter(path, "second")]);
    assert.deepEqual(exitCodes, [0, 0]);
    assert.equal(readSessionState(path).editedFiles?.length, 2 * getWritesPerWriter());
    rmSync(home, { recursive: true, force: true });
}

function assertLockOfADeadProcessIsTakenOverWithoutWaiting(): void {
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
}

function assertUpdateInAMissingStateFolderWritesWithoutWaiting(): void {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    const path = `${home}/not-made-yet/new-session.json`;
    const startedAt = Date.now();
    updateSessionState(path, markPonytailUltraInvoked);
    assert.ok(Date.now() - startedAt < 10000);
    assert.deepEqual(readSessionState(path), { ponytailUltraInvoked: true });
    rmSync(home, { recursive: true, force: true });
}

function assertTranscriptPathLosesItsJsonlExtension(): void {
    const stateDir = getStateDir();
    assert.equal(getSessionStatePath("/some/dir/abc-123.jsonl", stateDir), `${stateDir}/abc-123.json`);
}

function assertBareSessionIdIsAccepted(): void {
    const stateDir = getStateDir();
    assert.equal(getSessionStatePath("abc-123", stateDir), `${stateDir}/abc-123.json`);
}

function getSessionStatePathWithMissingStateDir(): string {
    const missingStateDir = undefined as unknown as string;
    return getSessionStatePath("abc-123", missingStateDir);
}

function assertMissingStateFolderThrows(): void {
    assert.throws(getSessionStatePathWithMissingStateDir, /state folder/);
}

function assertMissingFileReadsAsEmptyObject(): void {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    assert.deepEqual(readSessionState(`${home}/state/no-such-session.json`), {});
    rmSync(home, { recursive: true, force: true });
}

function assertWrittenStateRoundTripsThroughRead(): void {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    const path = `${home}/state/some-session.json`;
    writeSessionState(path, { ponytailUltraInvoked: true });
    assert.deepEqual(readSessionState(path), { ponytailUltraInvoked: true });
    rmSync(home, { recursive: true, force: true });
}

function assertWriteLeavesNoTemporaryFileBehind(): void {
    const home = mkdtempSync(`${tmpdir()}/session-state-`);
    const path = `${home}/state/atomic-session.json`;
    writeSessionState(path, { ponytailUltraInvoked: true });
    assert.deepEqual(readdirSync(dirname(path)), ["atomic-session.json"]);
    assert.deepEqual(readSessionState(path), { ponytailUltraInvoked: true });
    rmSync(home, { recursive: true, force: true });
}

test("test_two_writers_at_the_same_time_lose_no_change", assertTwoWritersAtTheSameTimeLoseNoChange);

test("test_lock_of_a_dead_process_is_taken_over_without_waiting_for_the_stale_time", assertLockOfADeadProcessIsTakenOverWithoutWaiting);

test("test_update_in_a_missing_state_folder_writes_without_waiting", assertUpdateInAMissingStateFolderWritesWithoutWaiting);

test("getSessionStatePath strips a transcript path's .jsonl extension", assertTranscriptPathLosesItsJsonlExtension);

test("getSessionStatePath accepts a bare session id", assertBareSessionIdIsAccepted);

test("getSessionStatePath throws when the state folder is undefined", assertMissingStateFolderThrows);

test("readSessionState returns an empty object when no file exists yet", assertMissingFileReadsAsEmptyObject);

test("writeSessionState creates the folder and the state round-trips through readSessionState", assertWrittenStateRoundTripsThroughRead);

test("writeSessionState leaves only the final json file behind, no leftover tmp file", assertWriteLeavesNoTemporaryFileBehind);
