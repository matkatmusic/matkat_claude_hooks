#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRepoWithSubmodule, executeCreateHook, executeGit, removeMadeRepoFolders } from "./worktreeCreateTestHelpers.ts";

test("create hook prints a worktree folder whose submodule has files", (t) => {
    t.after(removeMadeRepoFolders);
    const repoFolder = createRepoWithSubmodule();
    const result = executeCreateHook(repoFolder, "createHookBranchA");
    assert.equal(result.status, 0, result.stderr);
    const outputLines = result.stdout.trim().split("\n");
    const worktreeFolder = outputLines[outputLines.length - 1];
    assert.equal(existsSync(worktreeFolder), true);
    assert.equal(readdirSync(join(worktreeFolder, "sub")).includes("inside.txt"), true);
});

test("create hook exits non-zero when the branch already exists", (t) => {
    t.after(removeMadeRepoFolders);
    const repoFolder = createRepoWithSubmodule();
    executeGit(repoFolder, ["branch", "createHookBranchB"]);
    const result = executeCreateHook(repoFolder, "createHookBranchB");
    assert.notEqual(result.status, 0);
});
