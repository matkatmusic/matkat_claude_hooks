#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildCreateLines, buildUpdateLine, createFixture, executeCollect, writeLog, writeTaskFile } from "./collectTaskFactsFixture.ts";

function buildTitleLine(sessionId: string, customTitle: string): string {
    return JSON.stringify({ type: "custom-title", customTitle, sessionId });
}

async function assertInProgressTimeIsFoundFromFirstTaskUpdate(): Promise<void> {
    // Setup: task 7 created, then set in_progress twice.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "in_progress");
    const lines = [...buildCreateLines(7, "2026-11-10T10:00:00.000Z"), buildUpdateLine(7, "in_progress", "2026-11-10T11:00:00.000Z"), buildUpdateLine(7, "in_progress", "2026-11-10T12:00:00.000Z")];
    writeLog(fixture, "aaaaaaaa-1111", lines);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: the first in_progress time wins and the last event is the newest line.
    assert.equal(facts.openTasks[0].markedInProgress, "2026-11-10T11:00:00Z");
    assert.equal(facts.openTasks[0].lastEvent, "2026-11-10T12:00:00Z");
}

async function assertCreatorChatHasWorkedOnTaskFalse(): Promise<void> {
    // Setup: task 7 created in a titled chat and never updated.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeLog(fixture, "aaaaaaaa-1111", [buildTitleLine("aaaaaaaa-1111", "creator chat"), ...buildCreateLines(7, "2026-11-10T10:00:00.000Z")]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: the session list holds the chat title with workedOnTask false.
    assert.deepEqual(facts.openTasks[0].sessions, [{ name: "creator chat", workedOnTask: false }]);
}

async function assertUpdaterChatHasWorkedOnTaskTrue(): Promise<void> {
    // Setup: task 7 created in one chat, updated in a second chat with no title.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "in_progress");
    writeLog(fixture, "aaaaaaaa-1111", [buildTitleLine("aaaaaaaa-1111", "creator chat"), ...buildCreateLines(7, "2026-11-10T10:00:00.000Z")]);
    writeLog(fixture, "bbbbbbbb-2222", [buildUpdateLine(7, "in_progress", "2026-11-10T11:00:00.000Z")]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: creator false, updater true with the short id as name.
    assert.deepEqual(facts.openTasks[0].sessions, [{ name: "creator chat", workedOnTask: false }, { name: "bbbbbbbb", workedOnTask: true }]);
}

async function assertCreateLineWithOtherSubjectIsIgnored(): Promise<void> {
    // Setup: the result says Task #7 but the subject belongs to another task.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    const lines = buildCreateLines(7, "2026-11-10T10:00:00.000Z");
    writeLog(fixture, "aaaaaaaa-1111", [lines[0].replace("subject 7", "other subject"), lines[1]]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: no create time.
    assert.equal(facts.openTasks[0].created, "");
}

function main(): void {
    test("the in-progress time is found from the first TaskUpdate with that status", assertInProgressTimeIsFoundFromFirstTaskUpdate);
    test("a chat that only created the task has workedOnTask false", assertCreatorChatHasWorkedOnTaskFalse);
    test("a chat that sent a TaskUpdate has workedOnTask true and an untitled chat uses 8 characters of its id", assertUpdaterChatHasWorkedOnTaskTrue);
    test("a create line whose subject differs from the task file is ignored", assertCreateLineWithOtherSubjectIsIgnored);
}

if (import.meta.main) {
    main();
}
