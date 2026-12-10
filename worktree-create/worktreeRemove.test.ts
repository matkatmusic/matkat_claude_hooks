#!/usr/bin/env bun
import { test, after } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

class MadeRepoFolders {
    private static instance: MadeRepoFolders | undefined;
    public readonly folders: string[] = [];

    private constructor() {}

    public static getInstance(): MadeRepoFolders {
        if (!MadeRepoFolders.instance)
            MadeRepoFolders.instance = new MadeRepoFolders();
        return MadeRepoFolders.instance;
    }
}

function getCreateHookPath(): string {
    return fileURLToPath(new URL("./worktreeCreate.ts", import.meta.url));
}

function getRemoveHookPath(): string {
    return fileURLToPath(new URL("./worktreeRemove.ts", import.meta.url));
}

function executeGit(folder: string, args: string[]): string {
    return execFileSync("git", ["-C", folder, ...args], { encoding: "utf8" });
}

function createSubmoduleSourceFolder(): string {
    const sourceFolder = mkdtempSync(join(tmpdir(), "wtRemoveSource"));
    MadeRepoFolders.getInstance().folders.push(sourceFolder);
    execFileSync("git", ["init", "-q", sourceFolder]);
    executeGit(sourceFolder, ["config", "user.email", "t@t.t"]);
    executeGit(sourceFolder, ["config", "user.name", "t"]);
    writeFileSync(join(sourceFolder, "inside.txt"), "inside");
    executeGit(sourceFolder, ["add", "inside.txt"]);
    executeGit(sourceFolder, ["commit", "-q", "-m", "first"]);
    return sourceFolder;
}

function createRepoWithSubmodule(): string {
    const submoduleSourceFolder = createSubmoduleSourceFolder();
    const repoFolder = mkdtempSync(join(tmpdir(), "wtRemoveRepo"));
    MadeRepoFolders.getInstance().folders.push(repoFolder);
    execFileSync("git", ["init", "-q", repoFolder]);
    executeGit(repoFolder, ["config", "user.email", "t@t.t"]);
    executeGit(repoFolder, ["config", "user.name", "t"]);
    executeGit(repoFolder, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", submoduleSourceFolder, "sub"]);
    executeGit(repoFolder, ["commit", "-q", "-m", "add submodule"]);
    return repoFolder;
}

function createWorktreeWithCreateHook(repoFolder: string, branchName: string): string {
    const input = JSON.stringify({ hook_event_name: "WorktreeCreate", cwd: repoFolder, name: branchName });
    const result = spawnSync("bun", [getCreateHookPath()], { input, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const trimmedOutput = result.stdout.trim();
    const outputLines = trimmedOutput.split("\n");
    return outputLines.pop() as string;
}

function executeRemoveHook(worktreePath: string) {
    const input = JSON.stringify({ hook_event_name: "WorktreeRemove", cwd: worktreePath, worktree_path: worktreePath });
    return spawnSync("bun", [getRemoveHookPath()], { input, encoding: "utf8" });
}

function removeMadeRepoFolders(): void {
    for (const madeFolder of MadeRepoFolders.getInstance().folders) {
        rmSync(join(homedir(), "Programming", `${basename(madeFolder)}-worktrees`), { recursive: true, force: true });
        rmSync(madeFolder, { recursive: true, force: true });
    }
}

function test_remove_hook_removes_a_clean_worktree_and_git_forgets_it(): void {
    const repoFolder = createRepoWithSubmodule();
    const worktreePath = createWorktreeWithCreateHook(repoFolder, "removeHookBranchA");
    const result = executeRemoveHook(worktreePath);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(worktreePath), false);
    assert.equal(executeGit(repoFolder, ["worktree", "list"]).includes("removeHookBranchA"), false);
}

function test_remove_hook_keeps_a_worktree_with_an_uncommitted_change_and_exits_non_zero(): void {
    const repoFolder = createRepoWithSubmodule();
    const worktreePath = createWorktreeWithCreateHook(repoFolder, "removeHookBranchB");
    writeFileSync(join(worktreePath, "uncommitted.txt"), "change");
    const result = executeRemoveHook(worktreePath);
    assert.notEqual(result.status, 0);
    assert.equal(existsSync(worktreePath), true);
}

function main(): void {
    after(removeMadeRepoFolders);
    test("remove hook removes a clean worktree and git forgets it", test_remove_hook_removes_a_clean_worktree_and_git_forgets_it);
    test("remove hook keeps a worktree with an uncommitted change and exits non-zero", test_remove_hook_keeps_a_worktree_with_an_uncommitted_change_and_exits_non_zero);
}

if (import.meta.main) {
    main();
}
