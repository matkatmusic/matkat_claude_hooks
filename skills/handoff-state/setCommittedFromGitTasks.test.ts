#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { setCommittedFromGit } from "./setCommittedFromGit.ts";
import { createProject, readState, writeStateFile, writeTranscript } from "./setCommittedFromGitTestHelpers.ts";

function createToolUseLine(id: string, name: string, input: object): object {
    return { type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", id, name, input }] } };
}

function createToolResultLine(id: string, content: string | object[], isError?: boolean): object {
    return { type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content, is_error: isError }] } };
}

function listCreatedTaskLines(): object[] {
    return [
        createToolUseLine("t1", "TaskCreate", { subject: "a" }),
        createToolResultLine("t1", "Task #508 created successfully: a"),
        createToolUseLine("t2", "TaskCreate", { subject: "b" }),
        createToolResultLine("t2", [{ type: "text", text: "Task #507 created successfully: b" }]),
        createToolUseLine("t3", "TaskCreate", { subject: "a" }),
        createToolResultLine("t3", "Task #508 created successfully: a"),
        createToolUseLine("t4", "TaskUpdate", { taskId: "9", status: "completed" }),
        createToolResultLine("t4", "Updated task #9 status"),
    ];
}

function assertCreatedTasksAreSetFromTranscript(): void {
    // TaskCreate results (string or text-block content) name the task numbers: listed once each, first-seen order
    const root = createProject();
    writeTranscript(listCreatedTaskLines());
    const path = writeStateFile(root, []);
    setCommittedFromGit(path);
    assert.deepEqual(readState(path).createdTasks, [508, 507]);
}

function listFinishedTaskLines(): object[] {
    return [
        createToolUseLine("u1", "TaskUpdate", { taskId: "12", status: "in_progress" }),
        createToolResultLine("u1", "Updated task #12 status"),
        createToolUseLine("u2", "TaskUpdate", { taskId: "12", status: "completed" }),
        createToolResultLine("u2", "Updated task #12 status"),
        createToolUseLine("u3", "TaskUpdate", { taskId: "3", status: "deleted" }),
        createToolResultLine("u3", "Updated task #3 deleted"),
        createToolUseLine("u4", "TaskUpdate", { taskId: "12", status: "completed" }),
        createToolResultLine("u4", "Updated task #12 status"),
        createToolUseLine("u5", "TaskUpdate", { taskId: "77", status: "completed" }),
        createToolResultLine("u5", "Task not found", true),
    ];
}

function assertFinishedTasksAreSetFromTranscript(): void {
    // only completed and deleted TaskUpdate calls count, once each, even for a task this chat did not create
    const root = createProject();
    writeTranscript(listFinishedTaskLines());
    const path = writeStateFile(root, []);
    setCommittedFromGit(path);
    assert.deepEqual(readState(path).finishedTasks, [12, 3]);
}

function assertTaskListsAreEmptyWhenTranscriptHasNoTaskCalls(): void {
    // the agent's own createdTasks and finishedTasks values are overwritten by the chat log
    const root = createProject();
    const path = writeStateFile(root, []);
    writeFileSync(path, JSON.stringify({ ...readState(path), createdTasks: [1], finishedTasks: [2] }));
    setCommittedFromGit(path);
    assert.deepEqual(readState(path).createdTasks, []);
    assert.deepEqual(readState(path).finishedTasks, []);
}

function assertMissingTranscriptThrows(): void {
    // no transcript file for the session id: the script throws
    const root = createProject();
    const path = writeStateFile(root, []);
    process.env.HOME = mkdtempSync(`${tmpdir()}/handoff-state-empty-home-`);
    mkdirSync(`${process.env.HOME}/.claude/projects`, { recursive: true });
    function setCommittedWithMissingTranscript(): void {
        setCommittedFromGit(path);
    }
    assert.throws(setCommittedWithMissingTranscript, /transcript/);
}

function main(): void {
    test("sets createdTasks from the TaskCreate results in the chat log", assertCreatedTasksAreSetFromTranscript);
    test("sets finishedTasks from the completed and deleted TaskUpdate calls in the chat log", assertFinishedTasksAreSetFromTranscript);
    test("sets empty task lists when the chat log has no task calls", assertTaskListsAreEmptyWhenTranscriptHasNoTaskCalls);
    test("throws when the chat log file is missing", assertMissingTranscriptThrows);
}

if (import.meta.main) {
    main();
}
