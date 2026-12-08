// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

function getScriptPath(): string {
    return `${import.meta.dirname}/inProgressTaskList.ts`;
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
    const home = mkdtempSync(`${tmpdir()}/in-progress-task-list-`);
    const taskFolder = `${home}/.claude/tasks/${getTaskListId()}`;
    mkdirSync(taskFolder, { recursive: true });
    for (const task of tasks)
        writeFileSync(`${taskFolder}/${task.id}.json`, JSON.stringify(task));
    return home;
}

function getMixedStatusTasks() {
    return [
        { id: "10", subject: "ten pending", description: "d", status: "pending" },
        { id: "2", subject: "two pending", description: "d", status: "pending" },
        { id: "3", subject: "three working", description: "d", status: "in_progress" },
        { id: "4", subject: "four done", description: "d", status: "completed" },
    ];
}

function assertInProgressTaskListPrintsInProgressSubjects() {
    // Setup: a temp home with pending, in_progress and completed tasks.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with the plugin-namespaced "/in-progress-task-list".
    const result = executeHook("/matkat-hooks:in-progress-task-list", home, getTaskListId());
    // Verify: the reason is the in_progress subject only.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.equal(output.reason, "#3 three working");
}
test("test_in_progress_task_list_prints_in_progress_subjects", assertInProgressTaskListPrintsInProgressSubjects);

function assertPlainInProgressTaskListWorks() {
    // Setup: a temp home with pending, in_progress and completed tasks.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with "/in-progress-task-list".
    const result = executeHook("/in-progress-task-list", home, getTaskListId());
    // Verify: the reason is the in_progress subject only.
    assert.equal(JSON.parse(result.stdout).reason, "#3 three working");
}
test("test_plain_in_progress_task_list_works", assertPlainInProgressTaskListWorks);

function assertTaskListWithNoMatchingTasksSaysThereAreNone() {
    // Setup: a temp home with one completed task.
    const home = createHomeWithTasks([{ id: "4", subject: "four done", description: "d", status: "completed" }]);
    // Action: run the hook with "/in-progress-task-list".
    const result = executeHook("/in-progress-task-list", home, getTaskListId());
    // Verify: the reason is one short line saying there are none.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.equal(output.reason, "No in progress tasks.");
}
test("test_task_list_with_no_matching_tasks_says_there_are_none", assertTaskListWithNoMatchingTasksSaysThereAreNone);

function assertTaskListWithUnsetTaskListIdSaysItIsNotSet() {
    // Setup: a temp home with tasks and no CLAUDE_CODE_TASK_LIST_ID.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with "/in-progress-task-list".
    const result = executeHook("/in-progress-task-list", home, undefined);
    // Verify: the reason says the variable is not set.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.ok(output.reason.includes("CLAUDE_CODE_TASK_LIST_ID is not set"));
}
test("test_task_list_with_unset_task_list_id_says_it_is_not_set", assertTaskListWithUnsetTaskListIdSaysItIsNotSet);

function assertOtherPromptPrintsNothing() {
    // Setup: a temp home with tasks.
    const home = createHomeWithTasks(getMixedStatusTasks());
    // Action: run the hook with the pending command, which this hook ignores.
    const result = executeHook("/pending-task-list", home, getTaskListId());
    // Verify: exit code 0 and empty stdout.
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
}
test("test_other_prompt_prints_nothing", assertOtherPromptPrintsNothing);
