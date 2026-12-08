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
    function restoreHomeAndRemoveTemporaryHome(): void {
        process.env.HOME = originalHome;
        rmSync(temporaryHome, { recursive: true, force: true });
    }
    t.after(restoreHomeAndRemoveTemporaryHome);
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
    // Scenario: the repository has the branch main and the checked-out branch work. Only work holds only-on-work.txt.
    // Step 1: make the repository and add the worktree for team "plan check" and job "jobA".
    setTemporaryHomeUntilTestEnds(t);
    const repository = createRepositoryOnBranchWork();
    const result = addJobWorktree(repository, "plan check", "jobA");
    // Step 2: check the worktree has the file of the work branch, the base branch is work, and the branch name is safe.
    assert.equal(existsSync(join(result.worktreePath, "only-on-work.txt")), true);
    assert.equal(result.baseBranch, "work");
    assert.equal(result.branch, "claude-tmux-team/plan-check/jobA");
    assert.equal(executeGit(result.worktreePath, ["rev-parse", "--abbrev-ref", "HEAD"]), "claude-tmux-team/plan-check/jobA");
}

function test_addJobWorktree_copies_user_dispatch_file_into_the_worktree(t: TestContext): void {
    // Scenario: the repository has an untracked dispatcher/user-dispatch.json.
    // Step 1: make the repository with a committed dispatcher folder and write the untracked file.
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
    // Scenario: the work folder of the job already exists, for example after a computer restart.
    // Step 1: add the worktree and write a new file into it.
    setTemporaryHomeUntilTestEnds(t);
    const repository = createRepositoryOnBranchWork();
    const firstResult = addJobWorktree(repository, "plan check", "jobA");
    writeFileSync(join(firstResult.worktreePath, "written-later.txt"), "later");
    // Step 2: add the worktree again with the same arguments. Check the same path and branch, and the file stays.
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
