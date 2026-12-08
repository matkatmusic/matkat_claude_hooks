#!/usr/bin/env bun
import { after, before, describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, readdirSync, writeFileSync, realpathSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename } from "node:path";
import { spawnSync } from "node:child_process";

function getMainCheckout(): string {
    return `${homedir()}/Programming/dotfiles/claude/claude_hooks`;
}

function getScriptPath(): string {
    return `${getMainCheckout()}/worktreeSetup/newWorktree.sh`;
}

function getProgrammingDir(): string {
    return `${homedir()}/Programming`;
}

function getGitEnvironmentFlags(): string[] {
    return ["-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "protocol.file.allow=always"];
}

function executeGit(repoDir: string, gitArguments: string[]) {
    const gitRun = spawnSync("git", ["-C", repoDir, ...getGitEnvironmentFlags(), ...gitArguments], { encoding: "utf8" });
    assert.equal(gitRun.status, 0, `${gitRun.stdout}\n${gitRun.stderr}`);
}

function createRepoWithOneCommittedFile(): string {
    const repoDir = realpathSync(mkdtempSync(`${tmpdir()}/worktree-test-repo-`));
    executeGit(repoDir, ["init", "-b", "main"]);
    writeFileSync(`${repoDir}/file.txt`, "hello\n");
    executeGit(repoDir, ["add", "file.txt"]);
    executeGit(repoDir, ["commit", "-m", "first"]);
    return repoDir;
}

function getLastStdoutLine(stdout: string): string {
    const trimmedStdout = stdout.trimEnd();
    const stdoutLines = trimmedStdout.split("\n");
    return stdoutLines.at(-1) as string;
}

class ClaudeHooksRun {
    private static instance: ClaudeHooksRun | undefined;
    readonly branchName = `worktree-script-test-${process.pid}`;
    readonly worktreeDir = `${getProgrammingDir()}/claude_hooks-worktrees/${this.branchName}`;
    readonly submodulePaths = ["tests/external/tmux_lib", "typesafe-template/mod/typesafe-checks"];
    readonly scriptRun: ReturnType<typeof spawnSync>;

    private constructor() {
        this.scriptRun = spawnSync(getScriptPath(), [getMainCheckout(), this.branchName], { encoding: "utf8" });
    }

    static getInstance(): ClaudeHooksRun {
        if (!ClaudeHooksRun.instance)
            ClaudeHooksRun.instance = new ClaudeHooksRun();
        return ClaudeHooksRun.instance;
    }
}

class AnyRepoRun {
    private static instance: AnyRepoRun | undefined;
    readonly branchName = `worktree-any-repo-test-${process.pid}`;
    readonly submoduleSourceRepo: string;
    readonly tempRepo: string;
    readonly worktreesDir: string;
    readonly worktreeDir: string;
    readonly scriptRun: ReturnType<typeof spawnSync>;

    private constructor() {
        this.submoduleSourceRepo = createRepoWithOneCommittedFile();
        this.tempRepo = createRepoWithOneCommittedFile();
        this.worktreesDir = `${getProgrammingDir()}/${basename(this.tempRepo)}-worktrees`;
        this.worktreeDir = `${this.worktreesDir}/${this.branchName}`;
        executeGit(this.tempRepo, ["submodule", "add", this.submoduleSourceRepo, "sub"]);
        executeGit(this.tempRepo, ["commit", "-m", "add submodule"]);
        this.scriptRun = spawnSync(getScriptPath(), [this.tempRepo, this.branchName], { encoding: "utf8" });
    }

    static getInstance(): AnyRepoRun {
        if (!AnyRepoRun.instance)
            AnyRepoRun.instance = new AnyRepoRun();
        return AnyRepoRun.instance;
    }
}

class PlainRepoRun {
    private static instance: PlainRepoRun | undefined;
    readonly branchName = `worktree-plain-repo-test-${process.pid}`;
    readonly plainRepo: string;
    readonly worktreesDir: string;
    readonly worktreeDir: string;
    readonly scriptRun: ReturnType<typeof spawnSync>;

    private constructor() {
        this.plainRepo = createRepoWithOneCommittedFile();
        this.worktreesDir = `${getProgrammingDir()}/${basename(this.plainRepo)}-worktrees`;
        this.worktreeDir = `${this.worktreesDir}/${this.branchName}`;
        this.scriptRun = spawnSync(getScriptPath(), [this.plainRepo, this.branchName], { encoding: "utf8" });
    }

    static getInstance(): PlainRepoRun {
        if (!PlainRepoRun.instance)
            PlainRepoRun.instance = new PlainRepoRun();
        return PlainRepoRun.instance;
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

function test_newWorktree_exits_zero_and_prints_worktree_path_last_in_claude_hooks_repo(): void {
    const claudeHooksRun = ClaudeHooksRun.getInstance();
    // The script ran once in before(): it must exit with code 0.
    assert.equal(claudeHooksRun.scriptRun.status, 0, `${claudeHooksRun.scriptRun.stdout}\n${claudeHooksRun.scriptRun.stderr}`);
    // The last stdout line must be the absolute worktree path, nothing else.
    assert.equal(getLastStdoutLine(claudeHooksRun.scriptRun.stdout as string), claudeHooksRun.worktreeDir);
}

function test_newWorktree_fills_every_submodule(): void {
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

function test_newWorktree_copies_user_dispatch_settings(): void {
    const claudeHooksRun = ClaudeHooksRun.getInstance();
    // The untracked settings file must exist in the new worktree.
    assert.ok(existsSync(`${claudeHooksRun.worktreeDir}/dispatcher/user-dispatch.json`));
}

function describeClaudeHooksRepo(): void {
    before(createClaudeHooksRun);
    after(removeClaudeHooksWorktree);
    test("test_newWorktree_exits_zero_and_prints_worktree_path_last", test_newWorktree_exits_zero_and_prints_worktree_path_last_in_claude_hooks_repo);
    test("test_newWorktree_fills_every_submodule", test_newWorktree_fills_every_submodule);
    test("test_newWorktree_copies_user_dispatch_settings", test_newWorktree_copies_user_dispatch_settings);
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

function test_newWorktree_exits_zero_and_prints_worktree_path_last_in_any_repo(): void {
    const anyRepoRun = AnyRepoRun.getInstance();
    // The script must exit with code 0.
    assert.equal(anyRepoRun.scriptRun.status, 0, `${anyRepoRun.scriptRun.stdout}\n${anyRepoRun.scriptRun.stderr}`);
    // The last stdout line must be the worktree path in the folder named after the temp repo.
    assert.equal(getLastStdoutLine(anyRepoRun.scriptRun.stdout as string), anyRepoRun.worktreeDir);
}

function test_newWorktree_fills_submodule_in_any_repo(): void {
    const anyRepoRun = AnyRepoRun.getInstance();
    // The submodule folder in the worktree must contain files.
    assert.ok(readdirSync(`${anyRepoRun.worktreeDir}/sub`).length > 0, "sub is empty");
}

function describeAnyRepoWithOneSubmodule(): void {
    before(createAnyRepoRun);
    after(removeAnyRepoWorktree);
    test("test_newWorktree_exits_zero_and_prints_worktree_path_last", test_newWorktree_exits_zero_and_prints_worktree_path_last_in_any_repo);
    test("test_newWorktree_fills_submodule_in_any_repo", test_newWorktree_fills_submodule_in_any_repo);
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

function test_newWorktree_exits_zero_and_prints_worktree_path_last_in_plain_repo(): void {
    const plainRepoRun = PlainRepoRun.getInstance();
    // The script must exit with code 0.
    assert.equal(plainRepoRun.scriptRun.status, 0, `${plainRepoRun.scriptRun.stdout}\n${plainRepoRun.scriptRun.stderr}`);
    // The last stdout line must be the worktree path.
    assert.equal(getLastStdoutLine(plainRepoRun.scriptRun.stdout as string), plainRepoRun.worktreeDir);
}

function describePlainRepo(): void {
    before(createPlainRepoRun);
    after(removePlainRepoWorktree);
    test("test_newWorktree_exits_zero_and_prints_worktree_path_last", test_newWorktree_exits_zero_and_prints_worktree_path_last_in_plain_repo);
}

function main(): void {
    describe("claude_hooks repo", describeClaudeHooksRepo);
    describe("any repo with one file and one submodule", describeAnyRepoWithOneSubmodule);
    describe("repo with no .gitmodules and no package.json", describePlainRepo);
}

if (import.meta.main) {
    main();
}
