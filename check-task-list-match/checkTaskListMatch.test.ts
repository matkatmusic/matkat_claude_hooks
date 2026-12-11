#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRepo, createWorktree, executeHook } from "./checkTaskListMatchTestHelpers.ts";

test("test_allows_task_create_when_session_list_matches_project_list", () => {
    // Steps: a repo names the list "shared" in .claude/settings.json; the session uses "shared".
    const repoFolder = createRepo("settings.json", "shared");
    // The hook prints nothing: the call is allowed.
    assert.equal(executeHook("TaskCreate", repoFolder, "shared"), undefined);
});

test("test_denies_task_create_when_session_list_is_missing", () => {
    // Steps: a repo names the list "shared"; the session has no list name.
    const repoFolder = createRepo("settings.json", "shared");
    const output = executeHook("TaskCreate", repoFolder, undefined);
    // The hook denies the call and names the shared list.
    assert.equal(output.permissionDecision, "deny");
    assert.match(output.permissionDecisionReason, /shared/);
});

test("test_denies_task_update_when_session_list_differs_from_project_list", () => {
    // Steps: a repo names the list "shared"; the session uses a list named "other".
    const repoFolder = createRepo("settings.json", "shared");
    const output = executeHook("TaskUpdate", repoFolder, "other");
    assert.equal(output.permissionDecision, "deny");
    assert.match(output.permissionDecisionReason, /other/);
});

test("test_reads_list_name_from_settings_local_json", () => {
    // Steps: only the ignored settings.local.json names the list, so a worktree does not get it.
    const repoFolder = createRepo("settings.local.json", "shared");
    const output = executeHook("TaskCreate", repoFolder, undefined);
    assert.equal(output.permissionDecision, "deny");
});

test("test_finds_project_list_from_a_worktree_cwd", () => {
    // Steps: the repo names the list in settings.local.json; the chat runs in a worktree of the repo.
    const repoFolder = createRepo("settings.local.json", "shared");
    const worktreeFolder = createWorktree(repoFolder);
    // A session without the list name is denied.
    assert.equal(executeHook("TaskCreate", worktreeFolder, undefined).permissionDecision, "deny");
    // A session with the list name is allowed.
    assert.equal(executeHook("TaskCreate", worktreeFolder, "shared"), undefined);
});

test("test_finds_project_list_from_a_repo_nested_in_the_project_repo", () => {
    // Steps: the outer repo names the list "shared"; an inner repo inside it has no settings.
    const outerFolder = createRepo("settings.json", "shared");
    const innerFolder = `${outerFolder}/inner`;
    mkdirSync(innerFolder);
    execFileSync("git", ["init", "-q"], { cwd: innerFolder });
    // A session without the list name is denied.
    assert.equal(executeHook("TaskCreate", innerFolder, undefined).permissionDecision, "deny");
    // A session with the list name is allowed.
    assert.equal(executeHook("TaskCreate", innerFolder, "shared"), undefined);
});

test("test_allows_task_create_when_project_names_no_list", () => {
    // Steps: a repo has no task list setting; the session has none either.
    const repoFolder = createRepo("settings.json", undefined);
    assert.equal(executeHook("TaskCreate", repoFolder, undefined), undefined);
});
