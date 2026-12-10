#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildCreateLines, createFixture, executeCollect, writeLog, writeTaskFile } from "./collectTaskFactsFixture.ts";

function buildRequestBlobLine(taskNumber: number): string {
    const toolUseBlock = { type: "tool_use", id: "toolu_blob", name: "TaskUpdate", input: { taskId: String(taskNumber), status: "completed" } };
    return JSON.stringify({ type: "api-request-blob", hash: "abc", sessionId: "aaaaaaaa-1111", message: { content: [toolUseBlock] } });
}

async function assertCreateTimeIsFoundFromTaskCreateLine(): Promise<void> {
    // Setup: open task 7 created in one chat.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeLog(fixture, "aaaaaaaa-1111", buildCreateLines(7, "2026-11-10T10:00:00.123Z"));
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: created is in the roadmap date format without a fraction.
    assert.equal(facts.openTasks[0].created, "2026-11-10T10:00:00Z");
}

async function assertRequestBlobLineIsIgnored(): Promise<void> {
    // Setup: task 7 is open and the log holds only a request blob line with no timestamp.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeLog(fixture, "aaaaaaaa-1111", [buildRequestBlobLine(7)]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: the task has no event and no session.
    assert.equal(facts.openTasks[0].lastEvent, "");
    assert.deepEqual(facts.openTasks[0].sessions, []);
}

function main(): void {
    test("the create time is found from the TaskCreate line joined to its result", assertCreateTimeIsFoundFromTaskCreateLine);
    test("an api-request-blob line that repeats a TaskUpdate is ignored", assertRequestBlobLineIsIgnored);
}

if (import.meta.main) {
    main();
}
