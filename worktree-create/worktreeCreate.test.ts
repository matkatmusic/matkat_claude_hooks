#!/usr/bin/env bun
import { test, after } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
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

function getHookPath(): string {
    return fileURLToPath(new URL("./worktreeCreate.ts", import.meta.url));
}

function executeGit(folder: string, args: string[]): void {
    execFileSync("git", ["-C", folder, ...args], { stdio: "ignore" });
}

function createSubmoduleSourceFolder(): string {
    const sourceFolder = mkdtempSync(join(tmpdir(), "wtCreateSource"));
    MadeRepoFolders.getInstance().folders.push(sourceFolder);
    execFileSync("git", ["init", "-q", sourceFolder]);
    executeGit(sourceFolder, ["config", "user.email", "t@t.t"]);
    executeGit(sourceFolder, ["config", "user.name", "t"]);
    execFileSync("touch", [join(sourceFolder, "inside.txt")]);
    executeGit(sourceFolder, ["add", "inside.txt"]);
    executeGit(sourceFolder, ["commit", "-q", "-m", "first"]);
    return sourceFolder;
}

function createRepoWithSubmodule(): string {
    const submoduleSourceFolder = createSubmoduleSourceFolder();
    const repoFolder = mkdtempSync(join(tmpdir(), "wtCreateRepo"));
    MadeRepoFolders.getInstance().folders.push(repoFolder);
    execFileSync("git", ["init", "-q", repoFolder]);
    executeGit(repoFolder, ["config", "user.email", "t@t.t"]);
    executeGit(repoFolder, ["config", "user.name", "t"]);
    executeGit(repoFolder, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", submoduleSourceFolder, "sub"]);
    executeGit(repoFolder, ["commit", "-q", "-m", "add submodule"]);
    return repoFolder;
}

function executeCreateHook(repoFolder: string, branchName: string) {
    const input = JSON.stringify({ hook_event_name: "WorktreeCreate", cwd: repoFolder, name: branchName });
    return spawnSync("bun", [getHookPath()], { input, encoding: "utf8" });
}

function removeMadeRepoFolders(): void {
    for (const madeFolder of MadeRepoFolders.getInstance().folders) {
        rmSync(join(homedir(), "Programming", `${basename(madeFolder)}-worktrees`), { recursive: true, force: true });
        rmSync(madeFolder, { recursive: true, force: true });
    }
}

function test_create_hook_prints_a_worktree_folder_whose_submodule_has_files(): void {
    const repoFolder = createRepoWithSubmodule();
    const result = executeCreateHook(repoFolder, "createHookBranchA");
    assert.equal(result.status, 0, result.stderr);
    const outputLines = result.stdout.trim().split("\n");
    const worktreeFolder = outputLines[outputLines.length - 1];
    assert.equal(existsSync(worktreeFolder), true);
    assert.equal(readdirSync(join(worktreeFolder, "sub")).includes("inside.txt"), true);
}

function test_create_hook_exits_non_zero_when_the_branch_already_exists(): void {
    const repoFolder = createRepoWithSubmodule();
    executeGit(repoFolder, ["branch", "createHookBranchB"]);
    const result = executeCreateHook(repoFolder, "createHookBranchB");
    assert.notEqual(result.status, 0);
}

function main(): void {
    after(removeMadeRepoFolders);
    test("create hook prints a worktree folder whose submodule has files", test_create_hook_prints_a_worktree_folder_whose_submodule_has_files);
    test("create hook exits non-zero when the branch already exists", test_create_hook_exits_non_zero_when_the_branch_already_exists);
}

if (import.meta.main) {
    main();
}
