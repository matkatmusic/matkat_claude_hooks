#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateRoadmap } from "./checkRoadmap.ts";

function buildEntry(taskNumber: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return { taskNumber, started: "", session: [], status: "", branch: "", lastUpdated: "", blockedBy: "", completed: "", ...overrides };
}

function executeCheck(taskStatuses: Record<number, string>, entries: unknown[]) {
    const rootFolder = mkdtempSync(join(tmpdir(), "check-roadmap-"));
    const taskFolder = join(rootFolder, "tasks");
    mkdirSync(taskFolder);
    for (const [taskNumber, status] of Object.entries(taskStatuses))
        writeFileSync(join(taskFolder, `${taskNumber}.json`), JSON.stringify({ id: taskNumber, subject: "s", description: "d", status }));
    const roadmapFile = join(rootFolder, "roadmap.json");
    writeFileSync(roadmapFile, JSON.stringify(entries));
    return validateRoadmap(roadmapFile, taskFolder);
}

function containsFailureText(failures: string[], text: string): boolean {
    for (const failure of failures) {
        const isMatch = failure.includes(text);
        if (isMatch)
            return true;
    }
    return false;
}

function assertIntegerBlockerNotOpenFails(): void {
    // Setup: task 2 is blocked by task 1, and task 1 is completed.  Action: check the file.
    const result = executeCheck({ 1: "completed", 2: "pending" }, [buildEntry(1, { completed: "2026-11-13T09:30:00Z" }), buildEntry(2, { blockedBy: 1 })]);
    // Verification: a failure says the blocker is not open.
    assert.equal(containsFailureText(result.failures, "task 2: blockedBy 1 is not an open task"), true);
}

function assertIntegerBlockerPointingAtItselfFails(): void {
    // Setup: task 1 is blocked by task 1.  Action: check the file.
    const result = executeCheck({ 1: "pending" }, [buildEntry(1, { blockedBy: 1 })]);
    // Verification: a failure says the element blocks itself.
    assert.equal(containsFailureText(result.failures, "task 1: blockedBy points at itself"), true);
}

function assertIntegerBlockerLaterInArrayFails(): void {
    // Setup: task 1 is blocked by task 2, but task 2 comes after task 1.  Action: check the file.
    const result = executeCheck({ 1: "pending", 2: "pending" }, [buildEntry(1, { blockedBy: 2 }), buildEntry(2)]);
    // Verification: a failure says the blocker comes later.
    assert.equal(containsFailureText(result.failures, "task 1: blockedBy 2 comes later in the array"), true);
}

function assertIntegerBlockerOnClosedElementIsNotChecked(): void {
    // Setup: closed task 2 still holds blockedBy 1, and task 1 is completed.
    const entries = [buildEntry(1, { completed: "2026-11-13T09:30:00Z" }), buildEntry(2, { blockedBy: 1, completed: "2026-11-13T09:31:00Z" })];
    // Action: check the file.
    const result = executeCheck({ 1: "completed", 2: "completed" }, entries);
    // Verification: no failure.
    assert.deepEqual(result.failures, []);
}

function assertProseBlockerNamingLaterTaskPrintsLine(): void {
    // Setup: task 1 waits for "task 2 and the user", and task 2 comes later.  Action: check the file.
    const result = executeCheck({ 1: "pending", 2: "pending" }, [buildEntry(1, { blockedBy: "task 2 and the user" }), buildEntry(2)]);
    // Verification: one prose line, no failure.
    assert.deepEqual(result.failures, []);
    assert.deepEqual(result.proseLines, ["prose names later task: 1 -> 2 | task 2 and the user"]);
}

function main(): void {
    test("an integer blockedBy that is not an open task fails", assertIntegerBlockerNotOpenFails);
    test("an integer blockedBy that points at the element itself fails", assertIntegerBlockerPointingAtItselfFails);
    test("an integer blockedBy that sits later in the array fails", assertIntegerBlockerLaterInArrayFails);
    test("an integer blockedBy on a closed element is not checked", assertIntegerBlockerOnClosedElementIsNotChecked);
    test("a prose blockedBy that names a later open task prints a line and does not fail", assertProseBlockerNamingLaterTaskPrintsLine);
}

if (import.meta.main) {
    main();
}
