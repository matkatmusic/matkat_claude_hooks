// test-helpers
import { strict as assert } from "node:assert";
import { mkdirSync } from "node:fs";
import { basename } from "node:path";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { createRepoWithOneCommittedFile, executeGit, getProgrammingDir, getScriptPath } from "./newWorktreeTestHelpers.ts";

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
        process.once("exit", removeAnyRepoWorktree);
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
        process.once("exit", removePlainRepoWorktree);
    }

    public static getInstance(): PlainRepoRun {
        if (!PlainRepoRun.instance)
            PlainRepoRun.instance = new PlainRepoRun();
        return PlainRepoRun.instance;
    }
}

function removeAnyRepoWorktree(): void {
    const anyRepoRun = AnyRepoRun.getInstance();
    spawnSync("git", ["-C", anyRepoRun.tempRepo, "worktree", "remove", "--force", anyRepoRun.worktreeDir]);
    spawnSync("git", ["-C", anyRepoRun.tempRepo, "branch", "-D", anyRepoRun.branchName]);
    spawnSync("rm", ["-r", anyRepoRun.worktreesDir]);
    spawnSync("rm", ["-rf", anyRepoRun.tempRepo, anyRepoRun.submoduleSourceRepo]);
}

function removePlainRepoWorktree(): void {
    const plainRepoRun = PlainRepoRun.getInstance();
    spawnSync("git", ["-C", plainRepoRun.plainRepo, "worktree", "remove", "--force", plainRepoRun.worktreeDir]);
    spawnSync("git", ["-C", plainRepoRun.plainRepo, "branch", "-D", plainRepoRun.branchName]);
    spawnSync("rm", ["-r", plainRepoRun.worktreesDir]);
    spawnSync("rm", ["-rf", plainRepoRun.plainRepo]);
}

export function createWorktreeOfRepoWithVenv(): { repoDir: string; worktreeDir: string } {
    const repoDir = createRepoWithOneCommittedFile();
    mkdirSync(`${repoDir}/.venv`);
    const branchName = `worktree-venv-test-${process.pid}`;
    const worktreesDir = `${getProgrammingDir()}/${basename(repoDir)}-worktrees`;
    const worktreeDir = `${worktreesDir}/${branchName}`;
    const scriptRun = spawnSync(getScriptPath(), [repoDir, branchName], { encoding: "utf8", env: { ...process.env, HOME: homedir() } });
    assert.equal(scriptRun.status, 0, `${scriptRun.stdout}\n${scriptRun.stderr}`);
    function removeVenvRepoWorktree(): void {
        spawnSync("rm", ["-rf", worktreesDir, repoDir]);
    }
    process.once("exit", removeVenvRepoWorktree);
    return { repoDir, worktreeDir };
}

export function getAnyRepoRun(): AnyRepoRun {
    return AnyRepoRun.getInstance();
}

export function getPlainRepoRun(): PlainRepoRun {
    return PlainRepoRun.getInstance();
}
