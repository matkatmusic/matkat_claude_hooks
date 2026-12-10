import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { assertProofFails, assertProofPasses, createCommit, createEntry, createFolder, createHandoff, createRepo, createRepoWithSubmodule, executeCheck, executeGit } from "./proofTestHelpers.ts";

function getCommitHashStart(body: string): string {
    const hasher = createHash("sha1");
    hasher.update(`commit ${Buffer.byteLength(body)}\0${body}`);
    const hash = hasher.digest("hex");
    return hash.slice(0, 7);
}

function createTwoCommitsWithOneShortHash(repo: string): string {
    const tree = executeGit(repo, ["hash-object", "-t", "tree", "-w", "--stdin"], "");
    const bodiesByStart = new Map<string, string>();
    for (let number = 0; ; number++) {
        const body = `tree ${tree}\nauthor t <t@t> 0 +0000\ncommitter t <t@t> 0 +0000\n\n${number}\n`;
        const start = getCommitHashStart(body);
        const firstBody = bodiesByStart.get(start);
        if (firstBody !== undefined) {
            executeGit(repo, ["hash-object", "-t", "commit", "-w", "--stdin"], firstBody);
            executeGit(repo, ["hash-object", "-t", "commit", "-w", "--stdin"], body);
            return start;
        }
        bodiesByStart.set(start, body);
    }
}

function assertCommitInTheProjectPasses(): void {
    const repo = createRepo();
    assertProofPasses(createCommit(repo, "work"), repo);
}

function assertCommitOnlyInASubmodulePasses(): void {
    const repo = createRepoWithSubmodule();
    assertProofPasses(createCommit(join(repo, "lib"), "inside lib"), repo);
}

function assertCommitInASubmoduleOfALinkedWorktreePasses(): void {
    const repo = createRepoWithSubmodule();
    const worktree = join(createFolder(), "tree");
    executeGit(repo, ["worktree", "add", "-q", "-b", "side", worktree]);
    executeGit(worktree, ["submodule", "--quiet", "update", "--init"]);
    assertProofPasses(createCommit(join(worktree, "lib"), "inside the tree lib"), worktree);
}

function assertMissingCommitFails(): void {
    assertProofFails("abcdef1", createRepo(), /no commit with this hash/);
}

function assertShortHashOfTwoCommitsFails(): void {
    const repo = createRepo();
    assertProofFails(createTwoCommitsWithOneShortHash(repo), repo, /longer hash/);
}

function assertHashOfAFileObjectFails(): void {
    const repo = createRepo();
    const blob = executeGit(repo, ["hash-object", "-w", "--stdin"], "text");
    assertProofFails(blob, repo, /no commit with this hash/);
}

function assertCommitOutsideARepositoryFails(): void {
    assertProofFails("abcdef1", createFolder(), /not a git repository/);
}

function assertAnotherGitErrorThrows(): void {
    const result = executeCheck(createHandoff([createEntry("abcdef1")]), join(createFolder(), "missing"));
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /error: git/);
}

test("test_commit_in_the_project_passes", assertCommitInTheProjectPasses);
test("test_commit_only_in_a_submodule_passes", assertCommitOnlyInASubmodulePasses);
test("test_commit_in_a_submodule_of_a_linked_worktree_passes", assertCommitInASubmoduleOfALinkedWorktreePasses);
test("test_missing_commit_fails", assertMissingCommitFails);
test("test_short_hash_of_two_commits_fails", assertShortHashOfTwoCommitsFails);
test("test_hash_of_a_file_object_fails", assertHashOfAFileObjectFails);
test("test_commit_outside_a_repository_fails", assertCommitOutsideARepositoryFails);
test("test_another_git_error_throws", assertAnotherGitErrorThrows);
