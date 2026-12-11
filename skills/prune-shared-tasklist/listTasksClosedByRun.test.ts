#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildClosedTaskReport } from "./listTasksClosedByRun.ts";
import { createTaskFolder, getClosedBy, writeTask } from "./listTasksClosedByRunTestHelpers.ts";

test("a task with the matching closedBy is listed with its number and status", () => {
    // Setup: one task closed by this run.
    const taskFolder = createTaskFolder();
    writeTask(taskFolder, "7", "completed", { closedBy: getClosedBy() });
    // Action: build the report.
    const report = buildClosedTaskReport(taskFolder, getClosedBy());
    // Verification: one line with the number and the status.
    assert.deepEqual(report.split("\n"), ["#7 completed"]);
});

test("a task with a different closedBy or no metadata is left out", () => {
    // Setup: one task closed by another run, one with no metadata, one closed by this run.
    const taskFolder = createTaskFolder();
    writeTask(taskFolder, "1", "completed", { closedBy: "task-list pruning 2025-12-31" });
    writeTask(taskFolder, "2", "pending", undefined);
    writeTask(taskFolder, "3", "completed", { closedBy: getClosedBy() });
    // Action: build the report.
    const report = buildClosedTaskReport(taskFolder, getClosedBy());
    // Verification: only task 3 is listed.
    assert.deepEqual(report.split("\n"), ["#3 completed"]);
});

test("closed-by-run report lines are sorted by task number", () => {
    // Setup: matching tasks 10, 2 and 33.
    const taskFolder = createTaskFolder();
    writeTask(taskFolder, "10", "completed", { closedBy: getClosedBy() });
    writeTask(taskFolder, "2", "completed", { closedBy: getClosedBy() });
    writeTask(taskFolder, "33", "pending", { closedBy: getClosedBy() });
    // Action: build the report.
    const report = buildClosedTaskReport(taskFolder, getClosedBy());
    // Verification: the lines follow the task numbers, not the text order.
    assert.deepEqual(report.split("\n"), ["#2 completed", "#10 completed", "#33 pending"]);
});

test("closed-by-run report prints no task line when no task matches", () => {
    // Setup: one task that another run closed.
    const taskFolder = createTaskFolder();
    writeTask(taskFolder, "1", "completed", { closedBy: "other run" });
    // Action: build the report.
    const report = buildClosedTaskReport(taskFolder, getClosedBy());
    // Verification: no line starts with a task number sign.
    for (const line of report.split("\n"))
        assert.equal(line.startsWith("#"), false);
});
