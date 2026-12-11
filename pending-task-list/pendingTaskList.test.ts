#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createHomeWithTasks, executeHook, getMixedStatusTasks, getTaskListId } from "./pendingTaskListTestHelpers.ts";

test("test_pending_task_list_prints_pending_subjects_sorted_by_number", () => {
    // Setup: a temp home with pending, in_progress and completed tasks.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with "/pending-task-list".
    const result = executeHook("/pending-task-list", home, getTaskListId());
    // Verify: the reason is one subject per line, pending only, task 2 before task 10.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.equal(output.reason, "#2 two pending\n#10 ten pending");
});

test("test_namespaced_pending_task_list_works", () => {
    // Setup: a temp home with pending, in_progress and completed tasks.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with the plugin-namespaced command.
    const result = executeHook("/matkat-hooks:pending-task-list", home, getTaskListId());
    // Verify: the reason is the pending subjects.
    assert.equal(JSON.parse(result.stdout).reason, "#2 two pending\n#10 ten pending");
});

test("test_pending_task_list_with_no_pending_tasks_says_there_are_none", () => {
    // Setup: a temp home with one completed task.
    const home = createHomeWithTasks([{ id: "4", subject: "four done", description: "d", status: "completed" }]);
    // Action: run the hook with "/pending-task-list".
    const result = executeHook("/pending-task-list", home, getTaskListId());
    // Verify: the reason is one short line saying there are none.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.equal(output.reason, "No pending tasks.");
});

test("test_pending_task_list_with_unset_task_list_id_says_it_is_not_set", () => {
    // Setup: a temp home with tasks and no CLAUDE_CODE_TASK_LIST_ID.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with "/pending-task-list".
    const result = executeHook("/pending-task-list", home, undefined);
    // Verify: the reason says the variable is not set.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.ok(output.reason.includes("CLAUDE_CODE_TASK_LIST_ID is not set"));
});

test("test_pending_task_list_ignores_the_in_progress_prompt", () => {
    // Setup: a temp home with tasks.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with the in-progress command, which this hook ignores.
    const result = executeHook("/in-progress-task-list", home, getTaskListId());
    // Verify: exit code 0 and empty stdout.
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
});
