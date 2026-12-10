#!/usr/bin/env bun
import { after, before, describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { getLastStdoutLine, getMainCheckout, getProgrammingDir, getScriptPath } from "./newWorktreeTestHelpers.ts";

class ClaudeHooksRun {
    private static instance: ClaudeHooksRun | undefined;
    public readonly branchName = `worktree-script-test-${process.pid}`;
    public readonly worktreeDir = `${getProgrammingDir()}/claude_hooks-worktrees/${this.branchName}`;
    public readonly submodulePaths = ["tests/external/tmux_lib", "typesafe-template/mod/typesafe-checks"];
    public readonly scriptRun: ReturnType<typeof spawnSync>;

    private constructor() {
        this.scriptRun = spawnSync(getScriptPath(), [getMainCheckout(), this.branchName], { encoding: "utf8", env: { ...process.env, HOME: homedir() } });
    }

    public static getInstance(): ClaudeHooksRun {
        if (!ClaudeHooksRun.instance)
            ClaudeHooksRun.instance = new ClaudeHooksRun();
        return ClaudeHooksRun.instance;
    }
}

function createClaudeHooksRun(): void {
    ClaudeHooksRun.getInstance();
}

function removeClaudeHooksWorktree(): void {
    const claudeHooksRun = ClaudeHooksRun.getInstance();
    spawnSync("git", ["-C", getMainCheckout(), "worktree", "remove", "--force", claudeHooksRun.worktreeDir]);
    spawnSync("git", ["-C", getMainCheckout(), "branch", "-D", claudeHooksRun.branchName]);
}

function assert_newWorktree_exits_zero_and_prints_worktree_path_last_in_claude_hooks_repo(): void {
    const claudeHooksRun = ClaudeHooksRun.getInstance();
    // The script ran once in before(): it must exit with code 0.
    assert.equal(claudeHooksRun.scriptRun.status, 0, `${claudeHooksRun.scriptRun.stdout}\n${claudeHooksRun.scriptRun.stderr}`);
    // The last stdout line must be the absolute worktree path, nothing else.
    assert.equal(getLastStdoutLine(claudeHooksRun.scriptRun.stdout as string), claudeHooksRun.worktreeDir);
}

function assert_newWorktree_fills_every_submodule(): void {
    const claudeHooksRun = ClaudeHooksRun.getInstance();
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
}

function assert_newWorktree_copies_user_dispatch_settings(): void {
    const claudeHooksRun = ClaudeHooksRun.getInstance();
    // The untracked settings file must exist in the new worktree.
    assert.ok(existsSync(`${claudeHooksRun.worktreeDir}/dispatcher/user-dispatch.json`));
}

function registerClaudeHooksRepoTests(): void {
    before(createClaudeHooksRun);
    after(removeClaudeHooksWorktree);
    test("test_newWorktree_exits_zero_and_prints_worktree_path_last", assert_newWorktree_exits_zero_and_prints_worktree_path_last_in_claude_hooks_repo);
    test("test_newWorktree_fills_every_submodule", assert_newWorktree_fills_every_submodule);
    test("test_newWorktree_copies_user_dispatch_settings", assert_newWorktree_copies_user_dispatch_settings);
}

function main(): void {
    describe("claude_hooks repo", registerClaudeHooksRepoTests);
}

if (import.meta.main) {
    main();
}
