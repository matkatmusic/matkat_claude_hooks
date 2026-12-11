import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createEntry, createFolder, createHandoff, createRepo, createRepoWithSubmodule, executeCheck, executeGit } from "./proofTestHelpers.ts";
import { assertTaskProofPasses, createConfigFolderWithTask, createProjectWithTaskList, writeTaskListId } from "./taskProofTestHelpers.ts";

test("test_task_with_the_word_task_passes", () => {
    assertTaskProofPasses("task 172", 172);
});

test("test_task_with_a_number_sign_passes", () => {
    assertTaskProofPasses("#671", 671);
});

test("test_bare_task_number_passes", () => {
    assertTaskProofPasses("188", 188);
});

test("test_task_proof_is_read_without_case_and_outer_spaces", () => {
    assertTaskProofPasses(" Task 12 ", 12);
});

test("test_task_not_in_the_list_fails", () => {
    const configFolder = createConfigFolderWithTask("proj", 1);
    const handoffPath = createHandoff([createEntry("task 2")]);
    const result = executeCheck(handoffPath, createProjectWithTaskList("proj"), [], configFolder);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /not in the task list/);
});

test("test_project_without_a_task_list_uses_the_session_list", () => {
    const configFolder = createConfigFolderWithTask("abcdef12-0000-0000-0000-000000000000", 3);
    const result = executeCheck(createHandoff([createEntry("task 3")]), createRepo(), [], configFolder);
    assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("test_worktree_uses_the_task_list_of_the_main_folder", () => {
    // the settings file is only in the main folder
    const repo = createProjectWithTaskList("proj");
    const worktree = join(createFolder(), "tree");
    executeGit(repo, ["worktree", "add", "-q", "-b", "side", worktree]);
    const result = executeCheck(createHandoff([createEntry("task 4")]), worktree, [], createConfigFolderWithTask("proj", 4));
    assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("test_submodule_uses_the_task_list_of_the_superproject", () => {
    // only the superproject sets a task list
    const repo = createRepoWithSubmodule();
    writeTaskListId(repo, "proj");
    // the handoff root is the submodule
    const handoffPath = createHandoff([createEntry("task 5")]);
    const result = executeCheck(handoffPath, join(repo, "lib"), [], createConfigFolderWithTask("proj", 5));
    assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("test_submodule_and_superproject_without_a_task_list_use_the_session_list", () => {
    const repo = createRepoWithSubmodule();
    const configFolder = createConfigFolderWithTask("abcdef12-0000-0000-0000-000000000000", 6);
    const result = executeCheck(createHandoff([createEntry("task 6")]), join(repo, "lib"), [], configFolder);
    assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("test_submodule_keeps_its_own_task_list", () => {
    // both folders set a task list, and only the list of the submodule holds the task
    const repo = createRepoWithSubmodule();
    writeTaskListId(repo, "proj");
    writeTaskListId(join(repo, "lib"), "own");
    const handoffPath = createHandoff([createEntry("task 7")]);
    const result = executeCheck(handoffPath, join(repo, "lib"), [], createConfigFolderWithTask("own", 7));
    assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("test_folder_outside_a_repository_uses_the_session_list", () => {
    const configFolder = createConfigFolderWithTask("abcdef12-0000-0000-0000-000000000000", 8);
    const result = executeCheck(createHandoff([createEntry("task 8")]), createFolder(), [], configFolder);
    assert.equal(result.status, 0, result.stdout + result.stderr);
});
