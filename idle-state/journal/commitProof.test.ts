import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createTwoCommitsWithOneShortHash } from "./commitProofTestHelpers.ts";
import { assertProofFails, assertProofPasses, createCommit, createEntry, createFolder, createHandoff, createRepo, createRepoWithSubmodule, executeCheck, executeGit } from "./proofTestHelpers.ts";

test("test_commit_in_the_project_passes", () => {
    const repo = createRepo();
    assertProofPasses(createCommit(repo, "work"), repo);
});

test("test_commit_only_in_a_submodule_passes", () => {
    const repo = createRepoWithSubmodule();
    assertProofPasses(createCommit(join(repo, "lib"), "inside lib"), repo);
});

test("test_commit_in_a_submodule_of_a_linked_worktree_passes", () => {
    const repo = createRepoWithSubmodule();
    const worktree = join(createFolder(), "tree");
    executeGit(repo, ["worktree", "add", "-q", "-b", "side", worktree]);
    executeGit(worktree, ["submodule", "--quiet", "update", "--init"]);
    assertProofPasses(createCommit(join(worktree, "lib"), "inside the tree lib"), worktree);
});

test("test_missing_commit_fails", () => {
    assertProofFails("abcdef1", createRepo(), /no commit with this hash/);
});

test("test_short_hash_of_two_commits_fails", () => {
    const repo = createRepo();
    assertProofFails(createTwoCommitsWithOneShortHash(repo), repo, /longer hash/);
});

test("test_hash_of_a_file_object_fails", () => {
    const repo = createRepo();
    const blob = executeGit(repo, ["hash-object", "-w", "--stdin"], "text");
    assertProofFails(blob, repo, /no commit with this hash/);
});

test("test_commit_outside_a_repository_fails", () => {
    assertProofFails("abcdef1", createFolder(), /not a git repository/);
});

test("test_another_git_error_throws", () => {
    const result = executeCheck(createHandoff([createEntry("abcdef1")]), join(createFolder(), "missing"));
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /error: git/);
});
