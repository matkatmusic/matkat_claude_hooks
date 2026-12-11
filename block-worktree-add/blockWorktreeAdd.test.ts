#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeHook, getHookCwd, getSetupScript } from "./blockWorktreeAddTestHelpers.ts";

test("swaps `git worktree add <path> -b <branch>` for the setup script, in the hook cwd", () => {
    const output = executeHook("git worktree add ../wt -b feature");
    assert.equal(output.permissionDecision, "allow");
    assert.equal(output.updatedInput.command, `${getSetupScript()} '${getHookCwd()}' 'feature'`);
    assert.equal(output.updatedInput.description, "make a worktree");
});

test("swaps `git -C <dir> worktree add -b <branch> <path>` and uses the -C dir as repo folder", () => {
    const output = executeHook("git -C /other/repo worktree add -b feature ../wt");
    assert.equal(output.permissionDecision, "allow");
    assert.equal(output.updatedInput.command, `${getSetupScript()} '/other/repo' 'feature'`);
});

test("swaps `git worktree add <path>` and takes the branch from the path folder name", () => {
    const output = executeHook("git worktree add ../trees/fixBug");
    assert.equal(output.permissionDecision, "allow");
    assert.equal(output.updatedInput.command, `${getSetupScript()} '${getHookCwd()}' 'fixBug'`);
});

test("denies `git worktree add` joined to another command with &&", () => {
    const output = executeHook("cd x && git worktree add ../wt -b feature");
    assert.equal(output.permissionDecision, "deny");
    assert.equal(output.updatedInput, undefined);
});

test("denies `git worktree add <path> <existing branch>`", () => {
    const output = executeHook("git worktree add ../wt existingBranch");
    assert.equal(output.permissionDecision, "deny");
    assert.equal(output.updatedInput, undefined);
});

test("allows `git worktree list`", () => {
    assert.equal(executeHook("git worktree list"), undefined);
});

test("allows `git worktree remove x`", () => {
    assert.equal(executeHook("git worktree remove x"), undefined);
});

test("allows a command that runs newWorktree.sh", () => {
    assert.equal(executeHook(`${getSetupScript()} /work/myRepo feature`), undefined);
});
