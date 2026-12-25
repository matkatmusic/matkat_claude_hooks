#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync, realpathSync } from "node:fs";
import { getLastStdoutLine } from "./newWorktreeTestHelpers.ts";
import { createWorktreeOfRepoWithVenv, getAnyRepoRun, getPlainRepoRun } from "./newWorktreeTempReposTestHelpers.ts";

test("test_newWorktree_links_the_venv_folder_of_the_repo", () => {
    const run = createWorktreeOfRepoWithVenv();
    // The .venv of the worktree must be the .venv of the source repo.
    assert.equal(realpathSync(`${run.worktreeDir}/.venv`), `${run.repoDir}/.venv`);
});

test("test_newWorktree_makes_no_venv_link_without_a_venv", () => {
    const plainRepoRun = getPlainRepoRun();
    assert.equal(existsSync(`${plainRepoRun.worktreeDir}/.venv`), false);
});

test("test_newWorktree_exits_zero_and_prints_worktree_path_last_in_any_repo", () => {
    const anyRepoRun = getAnyRepoRun();
    // The script must exit with code 0.
    assert.equal(anyRepoRun.scriptRun.status, 0, `${anyRepoRun.scriptRun.stdout}\n${anyRepoRun.scriptRun.stderr}`);
    // The last stdout line must be the worktree path in the folder named after the temp repo.
    assert.equal(getLastStdoutLine(anyRepoRun.scriptRun.stdout as string), anyRepoRun.worktreeDir);
});

test("test_newWorktree_fills_submodule_in_any_repo", () => {
    const anyRepoRun = getAnyRepoRun();
    // The submodule folder in the worktree must contain files.
    assert.ok(readdirSync(`${anyRepoRun.worktreeDir}/sub`).length > 0, "sub is empty");
});

test("test_newWorktree_exits_zero_and_prints_worktree_path_last_in_plain_repo", () => {
    const plainRepoRun = getPlainRepoRun();
    // The script must exit with code 0.
    assert.equal(plainRepoRun.scriptRun.status, 0, `${plainRepoRun.scriptRun.stdout}\n${plainRepoRun.scriptRun.stderr}`);
    // The last stdout line must be the worktree path.
    assert.equal(getLastStdoutLine(plainRepoRun.scriptRun.stdout as string), plainRepoRun.worktreeDir);
});
