#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

function getScriptPath() {
    return `${import.meta.dirname}/taskDetails.ts`;
}

function getTaskListId() {
    return "demo-list";
}

function createHomeWithTask(taskNumber: string, task: Record<string, unknown>): string {
    const home = mkdtempSync(`${tmpdir()}/task-details-`);
    const taskFolder = `${home}/.claude/tasks/${getTaskListId()}`;
    mkdirSync(taskFolder, { recursive: true });
    writeFileSync(`${taskFolder}/${taskNumber}.json`, JSON.stringify(task));
    return home;
}

function executeHook(prompt: string, home: string, taskListId: string | undefined) {
    const env: Record<string, string | undefined> = { ...process.env, HOME: home };
    delete env.CLAUDE_CODE_TASK_LIST_ID;
    if (taskListId !== undefined)
        env.CLAUDE_CODE_TASK_LIST_ID = taskListId;
    const input = JSON.stringify({ hook_event_name: "UserPromptSubmit", prompt, cwd: home });
    return spawnSync("bun", [getScriptPath()], { encoding: "utf8", env, input });
}

function getCompletedTask() {
    return {
        id: "384",
        subject: "turn off only Stop hooks",
        description: "Write a marker file.\nSkip Stop hooks while it exists.",
        status: "completed",
        blocks: [],
        blockedBy: ["12", "13"],
        metadata: { source: "user" },
    };
}

function containsLineStartingWith(lines: string[], prefix: string): boolean {
    for (const line of lines) {
        if (line.startsWith(prefix))
            return true;
    }
    return false;
}

function assertFoundTaskPrintsSubjectAndDescription() {
    // Setup: a temp home with task 384 written to the task list folder.
    const home = createHomeWithTask("384", getCompletedTask());
    // Action: run the hook with "/task-details #384".
    const result = executeHook("/task-details #384", home, getTaskListId());
    // Verify: the block reason holds the header line, subject and description with real newlines.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.ok(output.reason.startsWith("Task #384 (completed): turn off only Stop hooks\n\nWrite a marker file.\nSkip Stop hooks while it exists."));
}

function assertOtherFieldsPrintAsKeyValueLines() {
    // Setup: a temp home with task 384 that has array, empty array and object fields.
    const home = createHomeWithTask("384", getCompletedTask());
    // Action: run the hook.
    const result = executeHook("/task-details #384", home, getTaskListId());
    // Verify: each other field is one "key: value" line, and id, subject, description, status are not repeated.
    const reason: string = JSON.parse(result.stdout).reason;
    const lines = reason.split("\n");
    assert.ok(lines.includes("blocks: (none)"));
    assert.ok(lines.includes("blockedBy: 12, 13"));
    assert.ok(lines.includes('metadata: {"source":"user"}'));
    assert.ok(!containsLineStartingWith(lines, "id:"));
    assert.ok(!containsLineStartingWith(lines, "status:"));
}

function assertNumberWithoutHashWorks() {
    // Setup: a temp home with task 384.
    const home = createHomeWithTask("384", getCompletedTask());
    // Action: run the hook with "/task-details 384".
    const result = executeHook("/task-details 384", home, getTaskListId());
    // Verify: the reason names task 384.
    assert.ok(JSON.parse(result.stdout).reason.startsWith("Task #384 (completed):"));
}

function assertNamespacedCommandWorks() {
    // Setup: a temp home with task 384.
    const home = createHomeWithTask("384", getCompletedTask());
    // Action: run the hook with the plugin-namespaced command.
    const result = executeHook("/matkat-hooks:task-details 384", home, getTaskListId());
    // Verify: the reason names task 384.
    assert.ok(JSON.parse(result.stdout).reason.startsWith("Task #384 (completed):"));
}

function assertMissingTaskFileSaysNotFoundWithFolder() {
    // Setup: a temp home with task 384 only.
    const home = createHomeWithTask("384", getCompletedTask());
    // Action: ask for task 999.
    const result = executeHook("/task-details #999", home, getTaskListId());
    // Verify: the reason says task 999 is not found in the task list folder.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.equal(output.reason, `Task #999: not found in ${home}/.claude/tasks/${getTaskListId()}`);
}

function assertUnsetTaskListIdSaysItIsNotSet() {
    // Setup: a temp home with task 384 and no CLAUDE_CODE_TASK_LIST_ID.
    const home = createHomeWithTask("384", getCompletedTask());
    // Action: run the hook.
    const result = executeHook("/task-details #384", home, undefined);
    // Verify: the reason says the variable is not set.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.ok(output.reason.includes("CLAUDE_CODE_TASK_LIST_ID is not set"));
}

function assertNoNumberPrintsUsage() {
    // Setup: a temp home with task 384.
    const home = createHomeWithTask("384", getCompletedTask());
    // Action: run the hook with no number.
    const result = executeHook("/task-details", home, getTaskListId());
    // Verify: the reason is the usage line.
    const output = JSON.parse(result.stdout);
    assert.equal(output.decision, "block");
    assert.equal(output.reason, "Usage: /task-details #<number>");
}

function assertOtherPromptPrintsNothing() {
    // Setup: a temp home with task 384.
    const home = createHomeWithTask("384", getCompletedTask());
    // Action: run the hook with a normal prompt.
    const result = executeHook("please fix the login bug", home, getTaskListId());
    // Verify: exit code 0 and empty stdout.
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
}

// Moved to pending-task-list/pendingTaskList.test.ts and in-progress-task-list/inProgressTaskList.test.ts.

function assertSimilarCommandNamePrintsNothing() {
    // Setup: a temp home with task 384.
    const home = createHomeWithTask("384", getCompletedTask());
    // Action: run the hook with "/task-details-extra 384".
    const result = executeHook("/task-details-extra 384", home, getTaskListId());
    // Verify: exit code 0 and empty stdout.
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
}

function main() {
    test("test_found_task_prints_subject_and_description", assertFoundTaskPrintsSubjectAndDescription);
    test("test_other_fields_print_as_key_value_lines", assertOtherFieldsPrintAsKeyValueLines);
    test("test_number_without_hash_works", assertNumberWithoutHashWorks);
    test("test_namespaced_command_works", assertNamespacedCommandWorks);
    test("test_missing_task_file_says_not_found_with_folder", assertMissingTaskFileSaysNotFoundWithFolder);
    test("test_unset_task_list_id_says_it_is_not_set", assertUnsetTaskListIdSaysItIsNotSet);
    test("test_no_number_prints_usage", assertNoNumberPrintsUsage);
    test("test_other_prompt_prints_nothing", assertOtherPromptPrintsNothing);
    test("test_similar_command_name_prints_nothing", assertSimilarCommandNamePrintsNothing);
}

if (import.meta.main) {
    main();
}
