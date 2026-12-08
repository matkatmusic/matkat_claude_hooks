import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addJobWorktree } from "./teamWorktree.ts";

// The script writes under ~/Programming. A temporary HOME keeps that out of the real home folder.
function setTemporaryHomeUntilTestEnds(t: TestContext): void {
    const originalHome = process.env.HOME;
    const temporaryHome = realpathSync(mkdtempSync(join(tmpdir(), "team-worktree-home-")));
    process.env.HOME = temporaryHome;
    function resetHomeAndRemoveTemporaryHome(): void {
        process.env.HOME = originalHome;
        rmSync(temporaryHome, { recursive: true, force: true });
    }
    t.after(resetHomeAndRemoveTemporaryHome);
}

function executeGit(repository: string, args: string[]): string {
    const result = spawnSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: repository, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
}

function createRepositoryOnBranchWork(): string {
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

function test_addJobWorktree_makes_the_worktree_from_the_checked_out_branch(t: TestContext): void {
    // Step 1: make a repository on branch work, then add the worktree for team "plan check".
    setTemporaryHomeUntilTestEnds(t);
    const repository = createRepositoryOnBranchWork();
    const result = addJobWorktree(repository, "plan check", "jobA");
    // Step 2: check the work branch file, the base branch, and the safe branch name.
    assert.equal(existsSync(join(result.worktreePath, "only-on-work.txt")), true);
    assert.equal(result.baseBranch, "work");
    assert.equal(result.branch, "claude-tmux-team/plan-check/jobA");
    assert.equal(executeGit(result.worktreePath, ["rev-parse", "--abbrev-ref", "HEAD"]), "claude-tmux-team/plan-check/jobA");
}

function test_addJobWorktree_copies_user_dispatch_file_into_the_worktree(t: TestContext): void {
    // Step 1: make a repository with a committed dispatcher folder and an untracked user-dispatch.json.
    setTemporaryHomeUntilTestEnds(t);
    const repository = createRepositoryOnBranchWork();
    mkdirSync(join(repository, "dispatcher"));
    writeFileSync(join(repository, "dispatcher", "dispatch.json"), "{}");
    executeGit(repository, ["add", "dispatcher/dispatch.json"]);
    executeGit(repository, ["commit", "-q", "-m", "dispatcher"]);
    writeFileSync(join(repository, "dispatcher", "user-dispatch.json"), "{}");
    // Step 2: add the worktree. Check that the worktree holds the file.
    const result = addJobWorktree(repository, "plan check", "jobA");
    assert.equal(existsSync(join(result.worktreePath, "dispatcher", "user-dispatch.json")), true);
}

// Obsolete: the script decides the worktree folder.

// Obsolete: the script runs the setup, not setup commands.

// Obsolete: the script runs the setup, not setup commands.

function test_addJobWorktree_throws_on_a_detached_head(t: TestContext): void {
    // Scenario: the repository has no checked-out branch.  Step: detach HEAD. Add the worktree. Check that it throws.
    setTemporaryHomeUntilTestEnds(t);
    const repository = createRepositoryOnBranchWork();
    executeGit(repository, ["checkout", "-q", "--detach"]);
    assert.throws(addJobWorktree.bind(null, repository, "plan check", "jobA"), /no checked-out branch/);
}

function test_addJobWorktree_uses_the_existing_work_folder_of_the_job(t: TestContext): void {
    // Step 1: add the worktree, then write a new file into it.
    setTemporaryHomeUntilTestEnds(t);
    const repository = createRepositoryOnBranchWork();
    const firstResult = addJobWorktree(repository, "plan check", "jobA");
    writeFileSync(join(firstResult.worktreePath, "written-later.txt"), "later");
    // Step 2: add the worktree again. Check the same path, the same branch, and the file stays.
    const secondResult = addJobWorktree(repository, "plan check", "jobA");
    assert.equal(secondResult.worktreePath, firstResult.worktreePath);
    assert.equal(secondResult.branch, firstResult.branch);
    assert.equal(existsSync(join(secondResult.worktreePath, "written-later.txt")), true);
}

// Obsolete: the script runs the setup, not setup commands.

test("test_addJobWorktree_makes_the_worktree_from_the_checked_out_branch", test_addJobWorktree_makes_the_worktree_from_the_checked_out_branch);
test("test_addJobWorktree_copies_user_dispatch_file_into_the_worktree", test_addJobWorktree_copies_user_dispatch_file_into_the_worktree);
test("test_addJobWorktree_throws_on_a_detached_head", test_addJobWorktree_throws_on_a_detached_head);
test("test_addJobWorktree_uses_the_existing_work_folder_of_the_job", test_addJobWorktree_uses_the_existing_work_folder_of_the_job);
