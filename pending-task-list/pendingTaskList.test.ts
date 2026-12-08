#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

function getScriptPath(): string {
    return `${import.meta.dirname}/pendingTaskList.ts`;
}

function getTaskListId(): string {
    return "demo-list";
}

function executeHook(prompt: string, home: string, taskListId: string | undefined) {
    const env: Record<string, string | undefined> = { ...process.env, HOME: home };
    delete env.CLAUDE_CODE_TASK_LIST_ID;
    if (taskListId !== undefined)
        env.CLAUDE_CODE_TASK_LIST_ID = taskListId;
    const input = JSON.stringify({ hook_event_name: "UserPromptSubmit", prompt, cwd: home });
    return spawnSync("bun", [getScriptPath()], { encoding: "utf8", env, input });
}

function createHomeWithTasks(tasks: Record<string, unknown>[]): string {
    const home = mkdtempSync(`${tmpdir()}/pending-task-list-`);
    const taskFolder = `${home}/.claude/tasks/${getTaskListId()}`;
    mkdirSync(taskFolder, { recursive: true });
    for (const task of tasks)
        writeFileSync(`${taskFolder}/${task.id}.json`, JSON.stringify(task));
    return home;
}

function getMixedStatusTasks(): Record<string, unknown>[] {
    return [
        { id: "10", subject: "ten pending", description: "d", status: "pending" },
        { id: "2", subject: "two pending", description: "d", status: "pending" },
        { id: "3", subject: "three working", description: "d", status: "in_progress" },
        { id: "4", subject: "four done", description: "d", status: "completed" },
    ];
}

function test_pending_task_list_prints_pending_subjects_sorted_by_number(): void {
    // Setup: a temp home with pending, in_progress and completed tasks.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with "/pending-task-list".
    const result = executeHook("/pending-task-list", home, getTaskListId());
    // Verify: the reason is one subject per line, pending only, task 2 before task 10.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.equal(output.reason, "#2 two pending\n#10 ten pending");
}

function test_namespaced_pending_task_list_works(): void {
    // Setup: a temp home with pending, in_progress and completed tasks.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with the plugin-namespaced command.
    const result = executeHook("/matkat-hooks:pending-task-list", home, getTaskListId());
    // Verify: the reason is the pending subjects.
    assert.equal(JSON.parse(result.stdout).reason, "#2 two pending\n#10 ten pending");
}

function test_task_list_with_no_matching_tasks_says_there_are_none(): void {
    // Setup: a temp home with one completed task.
    const home = createHomeWithTasks([{ id: "4", subject: "four done", description: "d", status: "completed" }]);
    // Action: run the hook with "/pending-task-list".
    const result = executeHook("/pending-task-list", home, getTaskListId());
    // Verify: the reason is one short line saying there are none.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.equal(output.reason, "No pending tasks.");
}

function test_task_list_with_unset_task_list_id_says_it_is_not_set(): void {
    // Setup: a temp home with tasks and no CLAUDE_CODE_TASK_LIST_ID.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with "/pending-task-list".
    const result = executeHook("/pending-task-list", home, undefined);
    // Verify: the reason says the variable is not set.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.ok(output.reason.includes("CLAUDE_CODE_TASK_LIST_ID is not set"));
}

function test_other_prompt_prints_nothing(): void {
    // Setup: a temp home with tasks.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with the in-progress command, which this hook ignores.
    const result = executeHook("/in-progress-task-list", home, getTaskListId());
    // Verify: exit code 0 and empty stdout.
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
}

function main(): void {
    test("test_pending_task_list_prints_pending_subjects_sorted_by_number", test_pending_task_list_prints_pending_subjects_sorted_by_number);
    test("test_namespaced_pending_task_list_works", test_namespaced_pending_task_list_works);
    test("test_task_list_with_no_matching_tasks_says_there_are_none", test_task_list_with_no_matching_tasks_says_there_are_none);
    test("test_task_list_with_unset_task_list_id_says_it_is_not_set", test_task_list_with_unset_task_list_id_says_it_is_not_set);
    test("test_other_prompt_prints_nothing", test_other_prompt_prints_nothing);
}

if (import.meta.main) {
    main();
}
