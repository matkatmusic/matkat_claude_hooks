#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildClosedTaskReport } from "./listTasksClosedByRun.ts";

function getClosedBy(): string {
    return "task-list pruning 2026-01-02";
}

function writeTask(taskFolder: string, taskId: string, status: string, metadata: Record<string, unknown> | undefined): void {
    const task: Record<string, unknown> = { id: taskId, subject: `task ${taskId}`, status };
    if (metadata !== undefined)
        task.metadata = metadata;
    writeFileSync(join(taskFolder, `${taskId}.json`), JSON.stringify(task));
}

function createTaskFolder(): string {
    return mkdtempSync(join(tmpdir(), "closed-tasks-"));
}

function assertMatchingClosedByTaskIsListedWithNumberAndStatus(): void {
    // Setup: one task closed by this run.
    const taskFolder = createTaskFolder();
    writeTask(taskFolder, "7", "completed", { closedBy: getClosedBy() });
    // Action: build the report.
    const report = buildClosedTaskReport(taskFolder, getClosedBy());
    // Verification: one line with the number and the status.
    assert.deepEqual(report.split("\n"), ["#7 completed"]);
}

function assertTaskWithDifferentClosedByOrNoMetadataIsLeftOut(): void {
    // Setup: one task closed by another run, one with no metadata, one closed by this run.
    const taskFolder = createTaskFolder();
    writeTask(taskFolder, "1", "completed", { closedBy: "task-list pruning 2025-12-31" });
    writeTask(taskFolder, "2", "pending", undefined);
    writeTask(taskFolder, "3", "completed", { closedBy: getClosedBy() });
    // Action: build the report.
    const report = buildClosedTaskReport(taskFolder, getClosedBy());
    // Verification: only task 3 is listed.
    assert.deepEqual(report.split("\n"), ["#3 completed"]);
}

function assertLinesAreSortedByTaskNumber(): void {
    // Setup: matching tasks 10, 2 and 33.
    const taskFolder = createTaskFolder();
    writeTask(taskFolder, "10", "completed", { closedBy: getClosedBy() });
    writeTask(taskFolder, "2", "completed", { closedBy: getClosedBy() });
    writeTask(taskFolder, "33", "pending", { closedBy: getClosedBy() });
    // Action: build the report.
    const report = buildClosedTaskReport(taskFolder, getClosedBy());
    // Verification: the lines follow the task numbers, not the text order.
    assert.deepEqual(report.split("\n"), ["#2 completed", "#10 completed", "#33 pending"]);
}

function assertNoTaskLineIsPrintedWhenNoTaskMatches(): void {
    // Setup: one task that another run closed.
    const taskFolder = createTaskFolder();
    writeTask(taskFolder, "1", "completed", { closedBy: "other run" });
    // Action: build the report.
    const report = buildClosedTaskReport(taskFolder, getClosedBy());
    // Verification: no line starts with a task number sign.
    for (const line of report.split("\n"))
        assert.equal(line.startsWith("#"), false);
}

function main(): void {
    test("a task with the matching closedBy is listed with its number and status", assertMatchingClosedByTaskIsListedWithNumberAndStatus);
    test("a task with a different closedBy or no metadata is left out", assertTaskWithDifferentClosedByOrNoMetadataIsLeftOut);
    test("lines are sorted by task number", assertLinesAreSortedByTaskNumber);
    test("no task line is printed when no task matches", assertNoTaskLineIsPrintedWhenNoTaskMatches);
}

if (import.meta.main) {
    main();
}
