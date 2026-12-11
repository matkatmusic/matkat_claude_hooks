#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildEntry, containsFailureText, executeCheck } from "./roadmapRulesTestHelpers.ts";

test("a duplicate taskNumber fails", () => {
    // Setup: task 1 appears twice.  Action: check the file.
    const result = executeCheck({ 1: "pending" }, [buildEntry(1), buildEntry(1)]);
    // Verification: a failure names the duplicate.
    assert.equal(containsFailureText(result.failures, "duplicate taskNumber"), true);
});

test("an element with keys in the wrong order fails", () => {
    // Setup: status comes before started.
    const wrongOrder = { taskNumber: 1, status: "", started: "", session: [], branch: "", lastUpdated: "", blockedBy: "", completed: "" };
    // Action: check the file.
    const result = executeCheck({ 1: "pending" }, [wrongOrder]);
    // Verification: a failure names the keys.
    assert.equal(containsFailureText(result.failures, "keys"), true);
});

test("an element with an extra key fails", () => {
    // Setup: a ninth key.  Action: check the file.
    const result = executeCheck({ 1: "pending" }, [{ ...buildEntry(1), extra: "" }]);
    // Verification: a failure names the keys.
    assert.equal(containsFailureText(result.failures, "keys"), true);
});

test("a session item with a non-boolean workedOnTask fails", () => {
    // Setup: workedOnTask is a string.  Action: check the file.
    const result = executeCheck({ 1: "pending" }, [buildEntry(1, { session: [{ name: "chat", workedOnTask: "yes" }] })]);
    // Verification: a failure names the session item.
    assert.equal(containsFailureText(result.failures, "session item"), true);
});

test("a session item with an extra key fails", () => {
    // Setup: a third key in the session item.  Action: check the file.
    const result = executeCheck({ 1: "pending" }, [buildEntry(1, { session: [{ name: "chat", workedOnTask: true, id: 1 }] })]);
    // Verification: a failure names the session item.
    assert.equal(containsFailureText(result.failures, "session item"), true);
});

test("an open task with no element fails", () => {
    // Setup: open task 2 is missing from the file.  Action: check the file.
    const result = executeCheck({ 1: "pending", 2: "pending" }, [buildEntry(1)]);
    // Verification: a failure names task 2.
    assert.equal(containsFailureText(result.failures, "task 2: open task has no element"), true);
});

test("an element of an open task with a completed time fails", () => {
    // Setup: task 1 is open but the element says it is completed.  Action: check the file.
    const result = executeCheck({ 1: "pending" }, [buildEntry(1, { completed: "2026-11-13T09:30:00Z" })]);
    // Verification: a failure says completed must be empty.
    assert.equal(containsFailureText(result.failures, "task 1: open task has a completed time"), true);
});

test("an element of a closed task with an empty completed fails", () => {
    // Setup: task 1 is completed but the element has no completed time.  Action: check the file.
    const result = executeCheck({ 1: "completed" }, [buildEntry(1)]);
    // Verification: a failure says completed is empty.
    assert.equal(containsFailureText(result.failures, "task 1: closed task has no completed time"), true);
});

test("a date that is not in the roadmap format fails", () => {
    // Setup: lastUpdated has a fraction of a second.  Action: check the file.
    const result = executeCheck({ 1: "pending" }, [buildEntry(1, { lastUpdated: "2026-11-13T09:30:00.123Z" })]);
    // Verification: a failure names lastUpdated.
    assert.equal(containsFailureText(result.failures, "lastUpdated"), true);
});
