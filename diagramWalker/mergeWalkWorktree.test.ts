#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, writeFileSync } from "node:fs";
import { executeGit } from "../worktreeSetup/newWorktreeTestHelpers.ts";
import { mergeWalkWorktree } from "./mergeWalkWorktree.ts";
import { addBareRemote, addSubmoduleFile, createSubmoduleCommit, createWalk, createWalkThatChangedATrackedHookFile, createWalkThatCommittedItsChange, executeMergeProgram, createWalkWithConflict,createWalkWithIgnoredVenvAndHookFolder, createWalkWithOneNewFile, createWalkWithSubmodules, createWalkWithVenvLinkAndHookFolder, modifySubmoduleFile, getGitOutput } from "./mergeWalkWorktreeTestHelpers.ts";

test("test_mergeWalkWorktree_makes_a_merge_commit_that_names_the_walk", () => {
    const made = createWalkWithOneNewFile();
    mergeWalkWorktree(made.worktreePath);
    assert.ok(existsSync(`${made.sourceRepo}/new.txt`));
    assert.equal(getGitOutput(made.sourceRepo, ["rev-list", "--parents", "-n", "1", "HEAD"]).split(" ").length, 3);
    assert.equal(getGitOutput(made.sourceRepo, ["log", "-1", "--format=%s", "HEAD^2"]), "walk walk1: debt fixes");
});

test("test_mergeWalkWorktree_pushes_nothing", () => {
    const made = createWalkWithOneNewFile();
    const remote = addBareRemote(made.sourceRepo);
    const before = getGitOutput(remote, ["show-ref"]);
    mergeWalkWorktree(made.worktreePath);
    assert.equal(getGitOutput(remote, ["show-ref"]), before);
});

test("test_mergeWalkWorktree_stops_on_a_conflict_and_leaves_it_in_the_source", () => {
    const made = createWalkWithConflict();
    assert.throws(mergeWalkWorktree.bind(null, made.worktreePath), /CONFLICT.*file\.txt/);
    assert.ok(getGitOutput(made.sourceRepo, ["rev-parse", "--verify", "MERGE_HEAD"]) !== "");
});

test("test_mergeWalkWorktree_commits_no_venv_link_and_no_claude_hooks_folder", () => {
    const made = createWalkWithVenvLinkAndHookFolder();
    mergeWalkWorktree(made.worktreePath);
    assert.equal(getGitOutput(made.sourceRepo, ["diff", "--name-only", "HEAD^1", "HEAD"]), "new.txt");
});

test("test_mergeWalkWorktree_works_when_the_repo_ignores_venv_and_claude_hooks", () => {
    const made = createWalkWithIgnoredVenvAndHookFolder();
    mergeWalkWorktree(made.worktreePath);
    assert.equal(getGitOutput(made.sourceRepo, ["diff", "--name-only", "HEAD^1", "HEAD"]), "new.txt");
});

test("test_mergeWalkWorktree_throws_and_names_each_changed_submodule", () => {
    const made = createWalkWithSubmodules(["edited", "added"]);
    modifySubmoduleFile(made, "edited");
    addSubmoduleFile(made, "added/new.txt");
    const head = getGitOutput(made.worktreePath, ["rev-parse", "HEAD"]);
    assert.throws(mergeWalkWorktree.bind(null, made.worktreePath), /added, edited/);
    assert.equal(getGitOutput(made.worktreePath, ["rev-parse", "HEAD"]), head);
});

test("test_mergeWalkWorktree_throws_for_a_commit_inside_a_submodule", () => {
    const made = createWalkWithSubmodules(["sub"]);
    createSubmoduleCommit(made, "sub");
    assert.throws(mergeWalkWorktree.bind(null, made.worktreePath), /submodule.*: sub$/);
});

test("test_mergeWalkWorktree_throws_for_a_submodule_commit_that_the_branch_already_holds", () => {
    const made = createWalkWithSubmodules(["sub"]);
    createSubmoduleCommit(made, "sub");
    executeGit(made.worktreePath, ["commit", "-q", "-am", "move sub"]);
    assert.throws(mergeWalkWorktree.bind(null, made.worktreePath), /submodule.*: sub$/);
});

test("test_mergeWalkWorktree_accepts_a_claude_hooks_folder_in_a_submodule", () => {
    const made = createWalkWithSubmodules(["sub"]);
    addSubmoduleFile(made, "sub/.claude_hooks/log.txt");
    writeFileSync(`${made.worktreePath}/new.txt`, "new\n");
    mergeWalkWorktree(made.worktreePath);
    assert.ok(existsSync(`${made.sourceRepo}/new.txt`));
});

test("test_mergeWalkWorktree_throws_when_the_source_is_on_another_branch", () => {
    const made = createWalkWithOneNewFile();
    executeGit(made.sourceRepo, ["checkout", "-q", "-b", "other"]);
    assert.throws(mergeWalkWorktree.bind(null, made.worktreePath), /is on other, not on main/);
});

test("test_mergeWalkWorktree_throws_and_lists_a_changed_tracked_file_of_the_source", () => {
    const made = createWalkWithOneNewFile();
    const head = getGitOutput(made.worktreePath, ["rev-parse", "HEAD"]);
    writeFileSync(`${made.sourceRepo}/file.txt`, "not committed\n");
    assert.throws(mergeWalkWorktree.bind(null, made.worktreePath), /file\.txt/);
    assert.equal(getGitOutput(made.worktreePath, ["rev-parse", "HEAD"]), head);
});

test("test_mergeWalkWorktree_merges_commits_that_the_walk_branch_already_holds", () => {
    const made = createWalkThatCommittedItsChange();
    mergeWalkWorktree(made.worktreePath);
    assert.ok(existsSync(`${made.sourceRepo}/new.txt`));
    assert.equal(getGitOutput(made.sourceRepo, ["rev-list", "--parents", "-n", "1", "HEAD"]).split(" ").length, 3);
});

test("test_mergeWalkWorktree_reports_nothing_to_merge_and_exits_0", () => {
    const made = createWalk();
    const head = getGitOutput(made.sourceRepo, ["rev-parse", "HEAD"]);
    const run = executeMergeProgram(made.worktreePath);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /nothing to merge/);
    assert.equal(getGitOutput(made.sourceRepo, ["rev-parse", "HEAD"]), head);
});

test("test_mergeWalkWorktree_commits_a_tracked_hook_file_and_no_untracked_one", () => {
    const made = createWalkThatChangedATrackedHookFile();
    mergeWalkWorktree(made.worktreePath);
    assert.equal(getGitOutput(made.sourceRepo, ["diff", "--name-only", "HEAD^1", "HEAD"]), ".claude_hooks/tracked.json");
});

test("test_mergeWalkWorktree_throws_for_a_folder_with_no_worktree_record", () => {
    assert.throws(mergeWalkWorktree.bind(null, createWalk().sourceRepo), /worktree\.json/);
});
