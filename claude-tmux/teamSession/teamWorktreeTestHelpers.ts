// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The script writes under ~/Programming. A temporary HOME keeps that out of the real home folder.
export function setTemporaryHomeUntilTestEnds(t: TestContext): void {
    const originalHome = process.env.HOME;
    const temporaryHome = realpathSync(mkdtempSync(join(tmpdir(), "team-worktree-home-")));
    process.env.HOME = temporaryHome;
    function resetHomeAndRemoveTemporaryHome(): void {
        process.env.HOME = originalHome;
        rmSync(temporaryHome, { recursive: true, force: true });
    }
    t.after(resetHomeAndRemoveTemporaryHome);
}

export function executeGit(repository: string, args: string[]): string {
    const result = spawnSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: repository, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
}

export function createRepositoryOnBranchWork(): string {
    const repository = mkdtempSync(join(tmpdir(), "team-worktree-"));
    executeGit(repository, ["init", "-q", "-b", "main"]);
    writeFileSync(join(repository, "first.txt"), "first");
    executeGit(repository, ["add", "first.txt"]);
    executeGit(repository, ["commit", "-q", "-m", "first"]);
    executeGit(repository, ["checkout", "-q", "-b", "work"]);
    writeFileSync(join(repository, "only-on-work.txt"), "work");
    executeGit(repository, ["add", "only-on-work.txt"]);
    executeGit(repository, ["commit", "-q", "-m", "second"]);
    return repository;
}
