import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createFolder, createRepo, createSubmodule, createWorktree } from "./journalTestHelpers.ts";
import { findMainProjectFolder } from "./mainProjectFolder.ts";

test("test_main_project_folder_of_a_main_folder_is_itself", () => {
    // the root is already the main folder
    const repo = createRepo();
    assert.equal(findMainProjectFolder(repo), repo);
});

test("test_main_project_folder_of_a_worktree_is_the_main_folder", () => {
    // the root is a worktree of a repository
    const repo = createRepo();
    const worktree = createWorktree(repo);
    assert.equal(findMainProjectFolder(worktree), repo);
});

test("test_main_project_folder_of_a_submodule_is_the_submodule_folder", () => {
    // a submodule keeps its git data inside the parent repository
    const submodule = createSubmodule(createRepo());
    assert.equal(findMainProjectFolder(submodule), submodule);
});

test("test_main_project_folder_of_a_submodule_worktree_is_the_submodule_folder", () => {
    const submodule = createSubmodule(createRepo());
    const worktree = createWorktree(submodule);
    assert.equal(findMainProjectFolder(worktree), submodule);
});

test("test_main_project_folder_outside_a_repository_is_the_folder_itself", () => {
    // the root is a folder with no git data
    const folder = createFolder();
    assert.equal(findMainProjectFolder(folder), folder);
});

test("test_main_project_folder_of_a_missing_folder_throws", () => {
    // git fails for a reason that is not "no repository": the error reaches the caller
    const missingFolder = join(createFolder(), "missing");
    assert.throws(findMainProjectFolder.bind(null, missingFolder), /cannot change to/);
});
