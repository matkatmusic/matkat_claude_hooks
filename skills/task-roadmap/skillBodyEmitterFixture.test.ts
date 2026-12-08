import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createFixture, executeEmitter, parseJsonBlock } from "./skillBodyEmitterFixture.ts";

function assertOpenCountCountsTheTasksThatAreNotCompleted(): void {
    // Setup: tasks 10 pending, 2 in_progress, 3 completed.
    const fixture = createFixture();
    // Action: run the emitter.
    const block = parseJsonBlock(executeEmitter(fixture, "fakelist"));
    // Verification: two open tasks.
    assert.equal(block.openCount, 2);
}

function assertNoJsonIsPrintedWithoutATaskListId(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action and verification: an unset id prints no block.
    assert.equal(executeEmitter(fixture, undefined).includes("```json"), false);
}

test("openCount counts the tasks that are not completed", assertOpenCountCountsTheTasksThatAreNotCompleted);

test("no JSON is printed without a task list id", assertNoJsonIsPrintedWithoutATaskListId);
