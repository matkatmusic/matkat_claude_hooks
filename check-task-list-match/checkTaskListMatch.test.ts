#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

function getHookFilePath(): string {
    return `${import.meta.dirname}/checkTaskListMatch.ts`;
}

function createRepo(settingsFileName: string, taskListId: string | undefined): string {
    const repoFolder = mkdtempSync(`${tmpdir()}/taskListMatch-`);
    execFileSync("git", ["init", "-q"], { cwd: repoFolder });
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first"], { cwd: repoFolder });
    if (taskListId !== undefined) {
        mkdirSync(`${repoFolder}/.claude`);
        writeFileSync(`${repoFolder}/.claude/${settingsFileName}`, JSON.stringify({ env: { CLAUDE_CODE_TASK_LIST_ID: taskListId } }));
    }
    return repoFolder;
}

function createWorktree(repoFolder: string): string {
    const worktreeFolder = `${repoFolder}-worktree`;
    execFileSync("git", ["worktree", "add", "-q", worktreeFolder, "-b", "feature"], { cwd: repoFolder });
    return worktreeFolder;
}

function executeHook(toolName: string, cwd: string, sessionTaskListId: string | undefined) {
    const env: Record<string, string | undefined> = { ...process.env, CLAUDE_CODE_TASK_LIST_ID: sessionTaskListId };
    const input = JSON.stringify({ hook_event_name: "PreToolUse", tool_name: toolName, cwd });
    const hook = spawnSync("bun", [getHookFilePath()], { input, encoding: "utf8", env });
    assert.equal(hook.status, 0, hook.stderr);
    const hasOutput = hook.stdout.trim() !== "";
    if (hasOutput)
        return JSON.parse(hook.stdout).hookSpecificOutput;
    return undefined;
}

function test_emit_nothing_when_session_list_matches_project_list(): void {
    // Steps: a repo names the list "shared" in .claude/settings.json; the session uses "shared".
    const repoFolder = createRepo("settings.json", "shared");
    // The hook prints nothing: the call is allowed.
    assert.equal(executeHook("TaskCreate", repoFolder, "shared"), undefined);
}

function test_deny_task_create_when_session_list_is_missing(): void {
    // Steps: a repo names the list "shared"; the session has no list name.
    const repoFolder = createRepo("settings.json", "shared");
    const output = executeHook("TaskCreate", repoFolder, undefined);
    // The hook denies the call and names the shared list.
    assert.equal(output.permissionDecision, "deny");
    assert.match(output.permissionDecisionReason, /shared/);
}

function test_deny_task_update_when_session_list_differs_from_project_list(): void {
    // Steps: a repo names the list "shared"; the session uses a list named "other".
    const repoFolder = createRepo("settings.json", "shared");
    const output = executeHook("TaskUpdate", repoFolder, "other");
    assert.equal(output.permissionDecision, "deny");
    assert.match(output.permissionDecisionReason, /other/);
}

function test_read_list_name_from_settings_local_json(): void {
    // Steps: only the ignored settings.local.json names the list, so a worktree does not get it.
    const repoFolder = createRepo("settings.local.json", "shared");
    const output = executeHook("TaskCreate", repoFolder, undefined);
    assert.equal(output.permissionDecision, "deny");
}

function test_find_project_list_from_a_worktree_cwd(): void {
    // Steps: the repo names the list in settings.local.json; the chat runs in a worktree of the repo.
    const repoFolder = createRepo("settings.local.json", "shared");
    const worktreeFolder = createWorktree(repoFolder);
    // A session without the list name is denied.
    assert.equal(executeHook("TaskCreate", worktreeFolder, undefined).permissionDecision, "deny");
    // A session with the list name is allowed.
    assert.equal(executeHook("TaskCreate", worktreeFolder, "shared"), undefined);
}

function test_find_project_list_from_a_repo_nested_in_the_project_repo(): void {
    // Steps: the outer repo names the list "shared"; an inner repo inside it has no settings.
    const outerFolder = createRepo("settings.json", "shared");
    const innerFolder = `${outerFolder}/inner`;
    mkdirSync(innerFolder);
    execFileSync("git", ["init", "-q"], { cwd: innerFolder });
    // A session without the list name is denied.
    assert.equal(executeHook("TaskCreate", innerFolder, undefined).permissionDecision, "deny");
    // A session with the list name is allowed.
    assert.equal(executeHook("TaskCreate", innerFolder, "shared"), undefined);
}

function test_emit_nothing_when_project_names_no_list(): void {
    // Steps: a repo has no task list setting; the session has none either.
    const repoFolder = createRepo("settings.json", undefined);
    assert.equal(executeHook("TaskCreate", repoFolder, undefined), undefined);
}

function main(): void {
    test("test_allows_task_create_when_session_list_matches_project_list", test_emit_nothing_when_session_list_matches_project_list);
    test("test_denies_task_create_when_session_list_is_missing", test_deny_task_create_when_session_list_is_missing);
    test("test_denies_task_update_when_session_list_differs_from_project_list", test_deny_task_update_when_session_list_differs_from_project_list);
    test("test_reads_list_name_from_settings_local_json", test_read_list_name_from_settings_local_json);
    test("test_finds_project_list_from_a_worktree_cwd", test_find_project_list_from_a_worktree_cwd);
    test("test_finds_project_list_from_a_repo_nested_in_the_project_repo", test_find_project_list_from_a_repo_nested_in_the_project_repo);
    test("test_allows_task_create_when_project_names_no_list", test_emit_nothing_when_project_names_no_list);
}

if (import.meta.main) {
    main();
}
