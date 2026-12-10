import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createFolder, createRepo, createSubmodule, createWorktree } from "./journalTestHelpers.ts";
import { findMainProjectFolder } from "./mainProjectFolder.ts";

function assertMainProjectFolderOfAMainFolderIsItself(): void {
    // the root is already the main folder
    const repo = createRepo();
    assert.equal(findMainProjectFolder(repo), repo);
}

function assertMainProjectFolderOfAWorktreeIsTheMainFolder(): void {
    // the root is a worktree of a repository
    const repo = createRepo();
    const worktree = createWorktree(repo);
    assert.equal(findMainProjectFolder(worktree), repo);
}

function assertMainProjectFolderOfASubmoduleIsTheSubmoduleFolder(): void {
    // a submodule keeps its git data inside the parent repository
    const submodule = createSubmodule(createRepo());
    assert.equal(findMainProjectFolder(submodule), submodule);
}

function assertMainProjectFolderOfASubmoduleWorktreeIsTheSubmoduleFolder(): void {
    const submodule = createSubmodule(createRepo());
    const worktree = createWorktree(submodule);
    assert.equal(findMainProjectFolder(worktree), submodule);
}

function assertMainProjectFolderOutsideARepositoryIsTheFolderItself(): void {
    // the root is a folder with no git data
    const folder = createFolder();
    assert.equal(findMainProjectFolder(folder), folder);
}

function assertMainProjectFolderOfAMissingFolderThrows(): void {
    // git fails for a reason that is not "no repository": the error reaches the caller
    const missingFolder = join(createFolder(), "missing");
    function findInMissingFolder(): void {
        findMainProjectFolder(missingFolder);
    }
    assert.throws(findInMissingFolder, /cannot change to/);
}

test("test_main_project_folder_of_a_main_folder_is_itself", assertMainProjectFolderOfAMainFolderIsItself);
test("test_main_project_folder_of_a_worktree_is_the_main_folder", assertMainProjectFolderOfAWorktreeIsTheMainFolder);
test("test_main_project_folder_of_a_submodule_is_the_submodule_folder", assertMainProjectFolderOfASubmoduleIsTheSubmoduleFolder);
test("test_main_project_folder_of_a_submodule_worktree_is_the_submodule_folder", assertMainProjectFolderOfASubmoduleWorktreeIsTheSubmoduleFolder);
test("test_main_project_folder_outside_a_repository_is_the_folder_itself", assertMainProjectFolderOutsideARepositoryIsTheFolderItself);
test("test_main_project_folder_of_a_missing_folder_throws", assertMainProjectFolderOfAMissingFolderThrows);
