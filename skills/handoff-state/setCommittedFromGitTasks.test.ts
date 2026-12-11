#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { setCommittedFromGit } from "./setCommittedFromGit.ts";
import { createProject, readState, writeStateFile, writeTranscript } from "./setCommittedFromGitTestHelpers.ts";
import { listCreatedTaskLines, listFinishedTaskLines } from "./setCommittedFromGitTasksTestHelpers.ts";

test("sets createdTasks from the TaskCreate results in the chat log", () => {
    // TaskCreate results (string or text-block content) name the task numbers: listed once each, first-seen order
    const root = createProject();
    writeTranscript(listCreatedTaskLines());
    const path = writeStateFile(root, []);
    setCommittedFromGit(path);
    assert.deepEqual(readState(path).createdTasks, [508, 507]);
});

test("sets finishedTasks from the completed and deleted TaskUpdate calls in the chat log", () => {
    // only completed and deleted TaskUpdate calls count, once each, even for a task this chat did not create
    const root = createProject();
    writeTranscript(listFinishedTaskLines());
    const path = writeStateFile(root, []);
    setCommittedFromGit(path);
    assert.deepEqual(readState(path).finishedTasks, [12, 3]);
});

test("sets empty task lists when the chat log has no task calls", () => {
    // the agent's own createdTasks and finishedTasks values are overwritten by the chat log
    const root = createProject();
    const path = writeStateFile(root, []);
    writeFileSync(path, JSON.stringify({ ...readState(path), createdTasks: [1], finishedTasks: [2] }));
    setCommittedFromGit(path);
    assert.deepEqual(readState(path).createdTasks, []);
    assert.deepEqual(readState(path).finishedTasks, []);
});

test("throws when the chat log file is missing", () => {
    // no transcript file for the session id: the script throws
    const root = createProject();
    const path = writeStateFile(root, []);
    process.env.HOME = mkdtempSync(`${tmpdir()}/handoff-state-empty-home-`);
    mkdirSync(`${process.env.HOME}/.claude/projects`, { recursive: true });
    function setCommittedWithMissingTranscript(): void {
        setCommittedFromGit(path);
    }
    assert.throws(setCommittedWithMissingTranscript, /transcript/);
});
