#!/usr/bin/env bun
import { after, before, describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync } from "node:fs";
import { basename } from "node:path";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { createRepoWithOneCommittedFile, executeGit, getLastStdoutLine, getProgrammingDir, getScriptPath } from "./newWorktreeTestHelpers.ts";

class AnyRepoRun {
    private static instance: AnyRepoRun | undefined;
    public readonly branchName = `worktree-any-repo-test-${process.pid}`;
    public readonly submoduleSourceRepo: string;
    public readonly tempRepo: string;
    public readonly worktreesDir: string;
    public readonly worktreeDir: string;
    public readonly scriptRun: ReturnType<typeof spawnSync>;

    private constructor() {
        this.submoduleSourceRepo = createRepoWithOneCommittedFile();
        this.tempRepo = createRepoWithOneCommittedFile();
        this.worktreesDir = `${getProgrammingDir()}/${basename(this.tempRepo)}-worktrees`;
        this.worktreeDir = `${this.worktreesDir}/${this.branchName}`;
        executeGit(this.tempRepo, ["submodule", "add", this.submoduleSourceRepo, "sub"]);
        executeGit(this.tempRepo, ["commit", "-m", "add submodule"]);
        this.scriptRun = spawnSync(getScriptPath(), [this.tempRepo, this.branchName], { encoding: "utf8", env: { ...process.env, HOME: homedir() } });
    }

    public static getInstance(): AnyRepoRun {
        if (!AnyRepoRun.instance)
            AnyRepoRun.instance = new AnyRepoRun();
        return AnyRepoRun.instance;
    }
}

class PlainRepoRun {
    private static instance: PlainRepoRun | undefined;
    public readonly branchName = `worktree-plain-repo-test-${process.pid}`;
    public readonly plainRepo: string;
    public readonly worktreesDir: string;
    public readonly worktreeDir: string;
    public readonly scriptRun: ReturnType<typeof spawnSync>;

    private constructor() {
        this.plainRepo = createRepoWithOneCommittedFile();
        this.worktreesDir = `${getProgrammingDir()}/${basename(this.plainRepo)}-worktrees`;
        this.worktreeDir = `${this.worktreesDir}/${this.branchName}`;
        this.scriptRun = spawnSync(getScriptPath(), [this.plainRepo, this.branchName], { encoding: "utf8", env: { ...process.env, HOME: homedir() } });
    }

    public static getInstance(): PlainRepoRun {
        if (!PlainRepoRun.instance)
            PlainRepoRun.instance = new PlainRepoRun();
        return PlainRepoRun.instance;
    }
}

function createAnyRepoRun(): void {
    AnyRepoRun.getInstance();
}

function removeAnyRepoWorktree(): void {
    const anyRepoRun = AnyRepoRun.getInstance();
    spawnSync("git", ["-C", anyRepoRun.tempRepo, "worktree", "remove", "--force", anyRepoRun.worktreeDir]);
    spawnSync("git", ["-C", anyRepoRun.tempRepo, "branch", "-D", anyRepoRun.branchName]);
    spawnSync("rm", ["-r", anyRepoRun.worktreesDir]);
    spawnSync("rm", ["-rf", anyRepoRun.tempRepo, anyRepoRun.submoduleSourceRepo]);
}

function assert_newWorktree_exits_zero_and_prints_worktree_path_last_in_any_repo(): void {
    const anyRepoRun = AnyRepoRun.getInstance();
    // The script must exit with code 0.
    assert.equal(anyRepoRun.scriptRun.status, 0, `${anyRepoRun.scriptRun.stdout}\n${anyRepoRun.scriptRun.stderr}`);
    // The last stdout line must be the worktree path in the folder named after the temp repo.
    assert.equal(getLastStdoutLine(anyRepoRun.scriptRun.stdout as string), anyRepoRun.worktreeDir);
}

function assert_newWorktree_fills_submodule_in_any_repo(): void {
    const anyRepoRun = AnyRepoRun.getInstance();
    // The submodule folder in the worktree must contain files.
    assert.ok(readdirSync(`${anyRepoRun.worktreeDir}/sub`).length > 0, "sub is empty");
}

function registerAnyRepoWithOneSubmoduleTests(): void {
    before(createAnyRepoRun);
    after(removeAnyRepoWorktree);
    test("test_newWorktree_exits_zero_and_prints_worktree_path_last", assert_newWorktree_exits_zero_and_prints_worktree_path_last_in_any_repo);
    test("test_newWorktree_fills_submodule_in_any_repo", assert_newWorktree_fills_submodule_in_any_repo);
}

function createPlainRepoRun(): void {
    PlainRepoRun.getInstance();
}

function removePlainRepoWorktree(): void {
    const plainRepoRun = PlainRepoRun.getInstance();
    spawnSync("git", ["-C", plainRepoRun.plainRepo, "worktree", "remove", "--force", plainRepoRun.worktreeDir]);
    spawnSync("git", ["-C", plainRepoRun.plainRepo, "branch", "-D", plainRepoRun.branchName]);
    spawnSync("rm", ["-r", plainRepoRun.worktreesDir]);
    spawnSync("rm", ["-rf", plainRepoRun.plainRepo]);
}

function assert_newWorktree_exits_zero_and_prints_worktree_path_last_in_plain_repo(): void {
    const plainRepoRun = PlainRepoRun.getInstance();
    // The script must exit with code 0.
    assert.equal(plainRepoRun.scriptRun.status, 0, `${plainRepoRun.scriptRun.stdout}\n${plainRepoRun.scriptRun.stderr}`);
    // The last stdout line must be the worktree path.
    assert.equal(getLastStdoutLine(plainRepoRun.scriptRun.stdout as string), plainRepoRun.worktreeDir);
}

function registerPlainRepoTests(): void {
    before(createPlainRepoRun);
    after(removePlainRepoWorktree);
    test("test_newWorktree_exits_zero_and_prints_worktree_path_last", assert_newWorktree_exits_zero_and_prints_worktree_path_last_in_plain_repo);
}

function main(): void {
    describe("any repo with one file and one submodule", registerAnyRepoWithOneSubmoduleTests);
    describe("repo with no .gitmodules and no package.json", registerPlainRepoTests);
}

if (import.meta.main) {
    main();
}
