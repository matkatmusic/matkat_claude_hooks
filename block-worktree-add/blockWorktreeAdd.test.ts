#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

function getHookFile() {
    return `${import.meta.dirname}/blockWorktreeAdd.ts`;
}

function getSetupScript() {
    return resolve(import.meta.dirname, "../worktreeSetup/newWorktree.sh");
}

function getHookCwd() {
    return "/work/myRepo";
}

function executeHook(command: string) {
    const input = JSON.stringify({ cwd: getHookCwd(), tool_input: { command, description: "make a worktree" } });
    const hook = spawnSync("bun", [getHookFile()], { input, encoding: "utf8" });
    const hasOutput = hook.stdout.trim() !== "";
    if (hasOutput)
        return JSON.parse(hook.stdout).hookSpecificOutput;
    return undefined;
}

function assertSwapsPathThenBranchFormForSetupScript() {
    const output = executeHook("git worktree add ../wt -b feature");
    assert.equal(output.permissionDecision, "allow");
    assert.equal(output.updatedInput.command, `${getSetupScript()} '${getHookCwd()}' 'feature'`);
    assert.equal(output.updatedInput.description, "make a worktree");
}

function assertSwapsDashCFormAndUsesDashCDirAsRepoFolder() {
    const output = executeHook("git -C /other/repo worktree add -b feature ../wt");
    assert.equal(output.permissionDecision, "allow");
    assert.equal(output.updatedInput.command, `${getSetupScript()} '/other/repo' 'feature'`);
}

function assertSwapsPathOnlyFormAndTakesBranchFromPathFolderName() {
    const output = executeHook("git worktree add ../trees/fixBug");
    assert.equal(output.permissionDecision, "allow");
    assert.equal(output.updatedInput.command, `${getSetupScript()} '${getHookCwd()}' 'fixBug'`);
}

function assertDeniesWorktreeAddJoinedWithAndAnd() {
    const output = executeHook("cd x && git worktree add ../wt -b feature");
    assert.equal(output.permissionDecision, "deny");
    assert.equal(output.updatedInput, undefined);
}

function assertDeniesWorktreeAddWithExistingBranch() {
    const output = executeHook("git worktree add ../wt existingBranch");
    assert.equal(output.permissionDecision, "deny");
    assert.equal(output.updatedInput, undefined);
}

function assertAllowsWorktreeList() {
    assert.equal(executeHook("git worktree list"), undefined);
}

function assertAllowsWorktreeRemove() {
    assert.equal(executeHook("git worktree remove x"), undefined);
}

function assertAllowsCommandThatRunsSetupScript() {
    assert.equal(executeHook(`${getSetupScript()} /work/myRepo feature`), undefined);
}

function main() {
    test("swaps `git worktree add <path> -b <branch>` for the setup script, in the hook cwd", assertSwapsPathThenBranchFormForSetupScript);
    test("swaps `git -C <dir> worktree add -b <branch> <path>` and uses the -C dir as repo folder", assertSwapsDashCFormAndUsesDashCDirAsRepoFolder);
    test("swaps `git worktree add <path>` and takes the branch from the path folder name", assertSwapsPathOnlyFormAndTakesBranchFromPathFolderName);
    test("denies `git worktree add` joined to another command with &&", assertDeniesWorktreeAddJoinedWithAndAnd);
    test("denies `git worktree add <path> <existing branch>`", assertDeniesWorktreeAddWithExistingBranch);
    test("allows `git worktree list`", assertAllowsWorktreeList);
    test("allows `git worktree remove x`", assertAllowsWorktreeRemove);
    test("allows a command that runs newWorktree.sh", assertAllowsCommandThatRunsSetupScript);
}

if (import.meta.main) {
    main();
}
