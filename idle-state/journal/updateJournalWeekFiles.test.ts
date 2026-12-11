import { test } from "node:test";
import { Database } from "bun:sqlite";
import { strict as assert } from "node:assert";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { updateJournalFiles } from "./updateJournal.ts";
import { getLockFile, spawnLockHolder, spawnUpdate } from "./updateJournalWeekFilesTestHelpers.ts";
import { addAll, createProject, createSmallAddition, createSplitChatProject, listJournalFileNames, listSessions, readWeekJournal, writeInput } from "./weekFileTestHelpers.ts";

test("a renamed chat shows the new name in every week file", () => {
    const projectRoot = createSplitChatProject();
    const renamed = createSmallAddition("2030-01-01", "a", "09:00", 9001);
    renamed.session.sessionName = "new name";
    addAll(projectRoot, [renamed]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2030-01-01 new name 1360"]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 2)), ["2030-01-01 new name 2"]);
});

test("a relative project root is refused", () => {
    const projectRoot = createProject();
    const inputFile = writeInput(projectRoot, createSmallAddition("2030-01-01", "a", "09:00", 1), "input.json");
    const update = updateJournalFiles.bind(null, "relative/folder", inputFile);
    assert.throws(update, /project root/);
    assert.equal(existsSync("relative/folder"), false);
});

// User ruling 2026-11-29: the database lock keeps its file, so there is no lock to remove.

test("a run waits while the lock is held", async () => {
    const projectRoot = createProject();
    const heldLock = new Database(getLockFile(projectRoot));
    heldLock.run("BEGIN EXCLUSIVE");
    const run = spawnUpdate(projectRoot, writeInput(projectRoot, createSmallAddition("2030-01-01", "a", "09:00", 1), "input.json"));
    const exit = once(run, "exit");
    await sleep(1000);
    assert.deepEqual(listJournalFileNames(projectRoot), []);
    heldLock.close();
    assert.deepEqual(await exit, [0, null]);
    assert.equal(readWeekJournal(projectRoot, 1).days.length, 1);
});

test("a killed run frees the lock", async () => {
    const projectRoot = createProject();
    const holder = spawnLockHolder(getLockFile(projectRoot));
    await once(holder.stdout, "data");
    holder.kill("SIGKILL");
    await once(holder, "exit");
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    assert.equal(readWeekJournal(projectRoot, 1).days.length, 1);
});

test("runs at one moment lose no entry", async () => {
    const projectRoot = createProject();
    const exits = [];
    for (let number = 1; number <= 12; number += 1) {
        const inputFile = writeInput(projectRoot, createSmallAddition("2030-01-01", "a", "09:00", number), `input${number}.json`);
        exits.push(once(spawnUpdate(projectRoot, inputFile), "exit"));
    }
    await Promise.all(exits);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2030-01-01 chat a 12"]);
});
