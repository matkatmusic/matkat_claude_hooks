#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildCreateLines, createFixture, executeCollect, writeLog, writeTaskFile } from "./collectTaskFactsFixture.ts";

test("the create time is found from the TaskCreate line joined to its result", async () => {
    // Setup: open task 7 created in one chat.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeLog(fixture, "aaaaaaaa-1111", buildCreateLines(7, "2026-11-10T10:00:00.123Z"));
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: created is in the roadmap date format without a fraction.
    assert.equal(facts.openTasks[0].created, "2026-11-10T10:00:00Z");
});

test("an api-request-blob line that repeats a TaskUpdate is ignored", async () => {
    // Setup: task 7 is open and the log holds only a request blob line with no timestamp.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    const toolUseBlock = { type: "tool_use", id: "toolu_blob", name: "TaskUpdate", input: { taskId: "7", status: "completed" } };
    const requestBlobLine = JSON.stringify({ type: "api-request-blob", hash: "abc", sessionId: "aaaaaaaa-1111", message: { content: [toolUseBlock] } });
    writeLog(fixture, "aaaaaaaa-1111", [requestBlobLine]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: the task has no event and no session.
    assert.equal(facts.openTasks[0].lastEvent, "");
    assert.deepEqual(facts.openTasks[0].sessions, []);
});
