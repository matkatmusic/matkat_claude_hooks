#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { readNewestWalkEnd } from "../skills/clear-debt-ratchet/watchDebtSession.ts";
import { basename, join } from "node:path";
import { createWalkWorktree } from "./walkWorktree.ts";
import { getWalkerLogPath } from "./walkerLog.ts";
import { createDetachedRepo, createLinkedWorktree, createRepo, createRunFileOfSubmoduleWalk, createRepoWithChangedFile, createRepoWithUntrackedFile, createSubfolderOfRepo, createSubmoduleFolder, executeRepoWalk } from "./walkWorktreeTestHelpers.ts";

test("test_createWalkWorktree_throws_and_lists_a_changed_tracked_file", () => {
    const repoDir = createRepoWithChangedFile();
    function createWorktreeOfChangedRepo() {
        return createWalkWorktree(repoDir, "walk1", undefined);
    }
    assert.throws(createWorktreeOfChangedRepo, /file\.txt/);
});

test("test_createWalkWorktree_starts_with_an_untracked_file", () => {
    const repoDir = createRepoWithUntrackedFile();
    assert.ok(createWalkWorktree(repoDir, "walk1", undefined) !== undefined);
});

test("test_createWalkWorktree_makes_no_worktree_when_the_switch_is_off", () => {
    assert.equal(createWalkWorktree(createRepo(), "walk1", "off"), undefined);
});

test("test_createWalkWorktree_makes_no_worktree_in_a_linked_worktree", () => {
    assert.equal(createWalkWorktree(createLinkedWorktree(), "walk1", undefined), undefined);
});

test("test_createWalkWorktree_throws_for_a_subfolder", () => {
    function createWorktreeOfSubfolder() {
        return createWalkWorktree(createSubfolderOfRepo(), "walk1", undefined);
    }
    assert.throws(createWorktreeOfSubfolder, /top folder/);
});

test("test_createWalkWorktree_makes_a_worktree_of_a_submodule_repo", () => {
    const submodule = createSubmoduleFolder();
    const made = createWalkWorktree(submodule, "walk1", undefined)!;
    assert.deepEqual([made.sourceRepo, made.sourceBranch], [realpathSync(submodule), "main"]);
    assert.ok(existsSync(`${made.worktreePath}/file.txt`));
});

test("test_createWalkWorktree_throws_for_a_detached_head", () => {
    function createWorktreeOfDetachedRepo() {
        return createWalkWorktree(createDetachedRepo(), "walk1", undefined);
    }
    assert.throws(createWorktreeOfDetachedRepo, /Check out a branch/);
});

test("test_the_watcher_finds_the_run_file_of_a_walk_started_in_a_submodule", () => {
    const submodule = createRunFileOfSubmoduleWalk();
    assert.deepEqual(readNewestWalkEnd(submodule, 0), { isEnded: true, currentBlock: "B_EXIT_COMPLETE" });
});

test("test_createWalkWorktree_names_the_branch_and_records_the_source", () => {
    const repoDir = createRepo();
    const made = createWalkWorktree(repoDir, "walk1", undefined)!;
    // walk-<repo name>-<walk name>-<yyyymmdd-hhmm>
    assert.match(basename(made.worktreePath), new RegExp(`^walk-${basename(repoDir)}-walk1-\\d{8}-\\d{4}$`));
    assert.deepEqual([made.sourceRepo, made.sourceBranch], [repoDir, "main"]);
    assert.ok(existsSync(`${made.worktreePath}/file.txt`));
    assert.deepEqual(JSON.parse(readFileSync(`${made.worktreePath}/.claude_hooks/diagramWalker/worktree.json`, "utf8")), made);
});

test("test_getWalkerLogPath_of_a_walk_worktree_is_the_source_log", () => {
    const repoDir = createRepo();
    const made = createWalkWorktree(repoDir, "walk1", undefined)!;
    assert.equal(getWalkerLogPath(made.worktreePath), join(repoDir, ".claude_hooks", "debtRatchet", "walker.log"));
});

test("test_walk_start_replaces_repoFolder_with_the_worktree", () => {
    const repoDir = createRepo();
    const savedValues = executeRepoWalk(repoDir);
    const [worktreePath] = savedValues.worktreePath;
    assert.notEqual(worktreePath, repoDir);
    assert.deepEqual([savedValues.repoFolder, savedValues.sourceRepo, savedValues.sourceBranch], [[worktreePath], [repoDir], ["main"]]);
});
