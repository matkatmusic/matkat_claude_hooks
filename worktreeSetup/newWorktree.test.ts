#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { getClaudeHooksRun, getLastStdoutLine } from "./newWorktreeTestHelpers.ts";

test("test_newWorktree_exits_zero_and_prints_worktree_path_last", () => {
    const claudeHooksRun = getClaudeHooksRun();
    // The script ran once, when the helper made the run: it must exit with code 0.
    assert.equal(claudeHooksRun.scriptRun.status, 0, `${claudeHooksRun.scriptRun.stdout}\n${claudeHooksRun.scriptRun.stderr}`);
    // The last stdout line must be the absolute worktree path, nothing else.
    assert.equal(getLastStdoutLine(claudeHooksRun.scriptRun.stdout as string), claudeHooksRun.worktreeDir);
});

test("test_newWorktree_fills_every_submodule", () => {
    const claudeHooksRun = getClaudeHooksRun();
    // Ask git for the submodule status of the new worktree.
    const submoduleStatus = spawnSync("git", ["-C", claudeHooksRun.worktreeDir, "submodule", "status", "--recursive"], { encoding: "utf8" });
    // No line may start with - (empty), + (wrong commit) or U (merge conflict).
    for (const statusLine of submoduleStatus.stdout.split("\n")) {
        assert.doesNotMatch(statusLine, /^[-+U]/, statusLine);
    }
    // Both submodule folders must contain files.
    for (const submodulePath of claudeHooksRun.submodulePaths) {
        assert.ok(readdirSync(`${claudeHooksRun.worktreeDir}/${submodulePath}`).length > 0, `${submodulePath} is empty`);
    }
});

test("test_newWorktree_copies_user_dispatch_settings", () => {
    const claudeHooksRun = getClaudeHooksRun();
    // The untracked settings file must exist in the new worktree.
    assert.ok(existsSync(`${claudeHooksRun.worktreeDir}/dispatcher/user-dispatch.json`));
});
