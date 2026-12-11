#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRepoWithSubmodule, createWorktreeWithCreateHook, executeGit, executeRemoveHook, removeMadeRepoFolders } from "./worktreeRemoveTestHelpers.ts";

test("remove hook removes a clean worktree and git forgets it", (t) => {
    t.after(removeMadeRepoFolders);
    const repoFolder = createRepoWithSubmodule();
    const worktreePath = createWorktreeWithCreateHook(repoFolder, "removeHookBranchA");
    const result = executeRemoveHook(worktreePath);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(worktreePath), false);
    assert.equal(executeGit(repoFolder, ["worktree", "list"]).includes("removeHookBranchA"), false);
});

test("remove hook keeps a worktree with an uncommitted change and exits non-zero", (t) => {
    t.after(removeMadeRepoFolders);
    const repoFolder = createRepoWithSubmodule();
    const worktreePath = createWorktreeWithCreateHook(repoFolder, "removeHookBranchB");
    writeFileSync(join(worktreePath, "uncommitted.txt"), "change");
    const result = executeRemoveHook(worktreePath);
    assert.notEqual(result.status, 0);
    assert.equal(existsSync(worktreePath), true);
});
