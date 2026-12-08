import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildOldEntry, buildUpdateLine, createFixture, executeCollect, writeLog, writeOldRoadmap, writeTaskFile } from "./collectTaskFactsFixture.ts";

async function assertClosedSinceLastRunHoldsTheCompletionTimeFromTheLogs(): Promise<void> {
    // Setup: old entry open, task file completed, a completed TaskUpdate in the logs.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "completed");
    writeLog(fixture, "aaaaaaaa-1111", [buildUpdateLine(7, "completed", "2026-11-13T09:30:00.000Z")]);
    writeOldRoadmap(fixture, [buildOldEntry(7, {})]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: one closed task with the log time, and it is not an open task.
    assert.deepEqual(facts.closedSinceLastRun, [{ taskNumber: 7, completedAt: "2026-11-13T09:30:00Z" }]);
    assert.equal(facts.openTasks.length, 0);
}

async function assertClosedSinceLastRunUsesTheCurrentTimeForAMissingTaskFile(): Promise<void> {
    // Setup: old entry open, no task file, no logs.
    const fixture = createFixture();
    writeOldRoadmap(fixture, [buildOldEntry(7, {})]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: one closed task with a time in the roadmap date format.
    assert.equal(facts.closedSinceLastRun.length, 1);
    assert.match(facts.closedSinceLastRun[0].completedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
}

async function assertOldEntryThatIsAlreadyCompletedIsNotListedAgain(): Promise<void> {
    // Setup: old entry has a completed time and the task file is completed.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "completed");
    writeOldRoadmap(fixture, [buildOldEntry(7, { completed: "2026-11-13T09:30:00Z" })]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: nothing closed since last run.
    assert.deepEqual(facts.closedSinceLastRun, []);
}

test("closedSinceLastRun holds the completion time from the logs for a task that is now completed", assertClosedSinceLastRunHoldsTheCompletionTimeFromTheLogs);

test("closedSinceLastRun uses the current time for a missing task file with no log line", assertClosedSinceLastRunUsesTheCurrentTimeForAMissingTaskFile);

test("an old entry that is already completed is not listed again", assertOldEntryThatIsAlreadyCompletedIsNotListedAgain);
