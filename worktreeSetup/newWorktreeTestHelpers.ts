// test-helpers
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, realpathSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

export function getMainCheckout(): string {
    return `${homedir()}/Programming/dotfiles/claude/claude_hooks`;
}

export function getScriptPath(): string {
    return `${getMainCheckout()}/worktreeSetup/newWorktree.sh`;
}

export function getProgrammingDir(): string {
    return `${homedir()}/Programming`;
}

function getGitEnvironmentFlags(): string[] {
    return ["-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "protocol.file.allow=always"];
}

export function executeGit(repoDir: string, gitArguments: string[]) {
    const gitRun = spawnSync("git", ["-C", repoDir, ...getGitEnvironmentFlags(), ...gitArguments], { encoding: "utf8" });
    assert.equal(gitRun.status, 0, `${gitRun.stdout}\n${gitRun.stderr}`);
}

export function createRepoWithOneCommittedFile(): string {
    const repoDir = realpathSync(mkdtempSync(`${tmpdir()}/worktree-test-repo-`));
    executeGit(repoDir, ["init", "-b", "main"]);
    writeFileSync(`${repoDir}/file.txt`, "hello\n");
    executeGit(repoDir, ["add", "file.txt"]);
    executeGit(repoDir, ["commit", "-m", "first"]);
    return repoDir;
}

export function getLastStdoutLine(stdout: string): string {
    const trimmedStdout = stdout.trimEnd();
    const stdoutLines = trimmedStdout.split("\n");
    return stdoutLines.at(-1) as string;
}

class ClaudeHooksRun {
    private static instance: ClaudeHooksRun | undefined;
    public readonly branchName = `worktree-script-test-${process.pid}`;
    public readonly worktreeDir = `${getProgrammingDir()}/claude_hooks-worktrees/${this.branchName}`;
    public readonly submodulePaths = ["tests/external/tmux_lib", "typesafe-template/mod/typesafe-checks"];
    public readonly scriptRun: ReturnType<typeof spawnSync>;

    private constructor() {
        this.scriptRun = spawnSync(getScriptPath(), [getMainCheckout(), this.branchName], { encoding: "utf8", env: { ...process.env, HOME: homedir() } });
        process.once("exit", removeClaudeHooksWorktree);
    }

    public static getInstance(): ClaudeHooksRun {
        if (!ClaudeHooksRun.instance)
            ClaudeHooksRun.instance = new ClaudeHooksRun();
        return ClaudeHooksRun.instance;
    }
}

function removeClaudeHooksWorktree(): void {
    const claudeHooksRun = ClaudeHooksRun.getInstance();
    spawnSync("git", ["-C", getMainCheckout(), "worktree", "remove", "--force", claudeHooksRun.worktreeDir]);
    spawnSync("git", ["-C", getMainCheckout(), "branch", "-D", claudeHooksRun.branchName]);
}

export function getClaudeHooksRun(): ClaudeHooksRun {
    return ClaudeHooksRun.getInstance();
}
