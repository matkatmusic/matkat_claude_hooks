#!/usr/bin/env bun
import { after, describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";
import { createRepoWithOneCommittedFile, executeGit, getLastStdoutLine, getMainCheckout, getProgrammingDir, getScriptPath } from "./newWorktreeTestHelpers.ts";

class MadeRepoFolders {
    private static instance: MadeRepoFolders | undefined;
    public readonly folders: string[] = [];

    private constructor() {}

    public static getInstance(): MadeRepoFolders {
        if (!MadeRepoFolders.instance)
            MadeRepoFolders.instance = new MadeRepoFolders();
        return MadeRepoFolders.instance;
    }
}

function createTrackedRepo(): string {
    const repoDir = createRepoWithOneCommittedFile();
    MadeRepoFolders.getInstance().folders.push(repoDir);
    return repoDir;
}

function removeMadeRepoFolders(): void {
    for (const folder of MadeRepoFolders.getInstance().folders) {
        rmSync(folder, { recursive: true, force: true });
    }
}

function assert_getMainCheckout_returns_claude_hooks_folder_under_home(): void {
    // Call the function.
    const mainCheckout = getMainCheckout();
    // The result must be the claude_hooks folder inside the Programming folder of the home folder.
    assert.equal(mainCheckout, `${homedir()}/Programming/dotfiles/claude/claude_hooks`);
}

function assert_getMainCheckout_returns_absolute_path_without_trailing_slash(): void {
    // Call the function.
    const mainCheckout = getMainCheckout();
    // The path must start at the root and must not end with a slash.
    assert.ok(mainCheckout.startsWith("/"));
    assert.ok(!mainCheckout.endsWith("/"));
}

function assert_getScriptPath_points_to_newWorktree_script_in_main_checkout(): void {
    // Call the function.
    const scriptPath = getScriptPath();
    // The result must be the newWorktree.sh file inside the worktreeSetup folder of the main checkout.
    assert.equal(scriptPath, `${getMainCheckout()}/worktreeSetup/newWorktree.sh`);
}

function assert_getScriptPath_points_to_existing_file(): void {
    // Call the function.
    const scriptPath = getScriptPath();
    // The file must exist on disk.
    assert.ok(existsSync(scriptPath));
}

function assert_getProgrammingDir_returns_programming_folder_under_home(): void {
    // Call the function.
    const programmingDir = getProgrammingDir();
    // The result must be the Programming folder of the home folder.
    assert.equal(programmingDir, `${homedir()}/Programming`);
}

function assert_executeGit_runs_command_in_given_folder(): void {
    // Make a repo with one commit.
    const repoDir = createTrackedRepo();
    // Create a branch with the function.
    executeGit(repoDir, ["branch", "side-branch"]);
    // Ask git directly for the branch list.
    const branchList = spawnSync("git", ["-C", repoDir, "branch", "--list", "side-branch"], { encoding: "utf8" });
    // The new branch must be in the list.
    assert.match(branchList.stdout, /side-branch/);
}

function assert_executeGit_throws_when_git_exits_non_zero(): void {
    // Make a repo with one commit.
    const repoDir = createTrackedRepo();
    // Run a git command that must fail: check out a branch that does not exist.  The function must throw.
    assert.throws(() => executeGit(repoDir, ["checkout", "branch-that-does-not-exist"]));
}

function assert_executeGit_throws_when_folder_is_not_a_repo(): void {
    // Use a folder that does not exist, then run a git command in it. The function must throw.
    assert.throws(() => executeGit("/nonexistent-folder-for-test", ["status"]));
}

function assert_executeGit_sets_commit_author_without_global_config(): void {
    // Make a repo with one commit.
    const repoDir = createTrackedRepo();
    // Read the author name of the commit.
    const authorName = spawnSync("git", ["-C", repoDir, "log", "-1", "--format=%an"], { encoding: "utf8" });
    // The author must be the fixed test name from the helper flags.
    assert.equal(authorName.stdout.trim(), "test");
}

function assert_createRepoWithOneCommittedFile_returns_existing_folder(): void {
    // Call the function.
    const repoDir = createTrackedRepo();
    // The returned folder must contain a .git entry.
    assert.ok(existsSync(`${repoDir}/.git`));
}

function assert_createRepoWithOneCommittedFile_writes_file_with_hello_text(): void {
    // Call the function.
    const repoDir = createTrackedRepo();
    // Read file.txt from the repo.
    const fileText = readFileSync(`${repoDir}/file.txt`, "utf8");
    // The text must be hello and one line break.
    assert.equal(fileText, "hello\n");
}

function assert_createRepoWithOneCommittedFile_makes_exactly_one_commit_on_main(): void {
    // Call the function.
    const repoDir = createTrackedRepo();
    // Count the commits on the main branch.
    const commitCount = spawnSync("git", ["-C", repoDir, "rev-list", "--count", "main"], { encoding: "utf8" });
    // There must be exactly one commit.
    assert.equal(commitCount.stdout.trim(), "1");
}

function assert_createRepoWithOneCommittedFile_leaves_clean_working_tree(): void {
    // Call the function.
    const repoDir = createTrackedRepo();
    // Ask git for the short status.
    const status = spawnSync("git", ["-C", repoDir, "status", "--porcelain"], { encoding: "utf8" });
    // The status must be empty: the file is committed.
    assert.equal(status.stdout, "");
}

function assert_createRepoWithOneCommittedFile_returns_different_folder_each_call(): void {
    // Call the function two times.
    const firstRepoDir = createTrackedRepo();
    const secondRepoDir = createTrackedRepo();
    // The two folders must differ.
    assert.notEqual(firstRepoDir, secondRepoDir);
}

function assert_getLastStdoutLine_returns_last_line_of_many(): void {
    // Give the function three lines.
    const lastLine = getLastStdoutLine("first\nsecond\nthird\n");
    // The result must be the third line.
    assert.equal(lastLine, "third");
}

function assert_getLastStdoutLine_returns_only_line_when_there_is_one(): void {
    // Give the function one line with no line break.
    const lastLine = getLastStdoutLine("only");
    // The result must be that line.
    assert.equal(lastLine, "only");
}

function assert_getLastStdoutLine_ignores_many_trailing_line_breaks(): void {
    // Give the function a line followed by many line breaks and spaces.
    const lastLine = getLastStdoutLine("first\nsecond\n\n\n  \n");
    // The result must be the last line that has text.
    assert.equal(lastLine, "second");
}

function assert_getLastStdoutLine_returns_empty_string_for_empty_input(): void {
    // Give the function an empty string.
    const lastLine = getLastStdoutLine("");
    // The result must be an empty string.
    assert.equal(lastLine, "");
}

function assert_getLastStdoutLine_keeps_leading_spaces_of_last_line(): void {
    // Give the function a last line that starts with spaces.
    const lastLine = getLastStdoutLine("first\n  indented\n");
    // The spaces at the start must stay.
    assert.equal(lastLine, "  indented");
}

function registerGetMainCheckoutTests(): void {
    test("test_getMainCheckout_returns_claude_hooks_folder_under_home", assert_getMainCheckout_returns_claude_hooks_folder_under_home);
    test("test_getMainCheckout_returns_absolute_path_without_trailing_slash", assert_getMainCheckout_returns_absolute_path_without_trailing_slash);
}

function registerGetScriptPathTests(): void {
    test("test_getScriptPath_points_to_newWorktree_script_in_main_checkout", assert_getScriptPath_points_to_newWorktree_script_in_main_checkout);
    test("test_getScriptPath_points_to_existing_file", assert_getScriptPath_points_to_existing_file);
}

function registerGetProgrammingDirTests(): void {
    test("test_getProgrammingDir_returns_programming_folder_under_home", assert_getProgrammingDir_returns_programming_folder_under_home);
}

function registerExecuteGitTests(): void {
    after(removeMadeRepoFolders);
    test("test_executeGit_runs_command_in_given_folder", assert_executeGit_runs_command_in_given_folder);
    test("test_executeGit_throws_when_git_exits_non_zero", assert_executeGit_throws_when_git_exits_non_zero);
    test("test_executeGit_throws_when_folder_is_not_a_repo", assert_executeGit_throws_when_folder_is_not_a_repo);
    test("test_executeGit_sets_commit_author_without_global_config", assert_executeGit_sets_commit_author_without_global_config);
}

function registerCreateRepoWithOneCommittedFileTests(): void {
    after(removeMadeRepoFolders);
    test("test_createRepoWithOneCommittedFile_returns_existing_folder", assert_createRepoWithOneCommittedFile_returns_existing_folder);
    test("test_createRepoWithOneCommittedFile_writes_file_with_hello_text", assert_createRepoWithOneCommittedFile_writes_file_with_hello_text);
    test("test_createRepoWithOneCommittedFile_makes_exactly_one_commit_on_main", assert_createRepoWithOneCommittedFile_makes_exactly_one_commit_on_main);
    test("test_createRepoWithOneCommittedFile_leaves_clean_working_tree", assert_createRepoWithOneCommittedFile_leaves_clean_working_tree);
    test("test_createRepoWithOneCommittedFile_returns_different_folder_each_call", assert_createRepoWithOneCommittedFile_returns_different_folder_each_call);
}

function registerGetLastStdoutLineTests(): void {
    test("test_getLastStdoutLine_returns_last_line_of_many", assert_getLastStdoutLine_returns_last_line_of_many);
    test("test_getLastStdoutLine_returns_only_line_when_there_is_one", assert_getLastStdoutLine_returns_only_line_when_there_is_one);
    test("test_getLastStdoutLine_ignores_many_trailing_line_breaks", assert_getLastStdoutLine_ignores_many_trailing_line_breaks);
    test("test_getLastStdoutLine_returns_empty_string_for_empty_input", assert_getLastStdoutLine_returns_empty_string_for_empty_input);
    test("test_getLastStdoutLine_keeps_leading_spaces_of_last_line", assert_getLastStdoutLine_keeps_leading_spaces_of_last_line);
}

function main(): void {
    describe("getMainCheckout", registerGetMainCheckoutTests);
    describe("getScriptPath", registerGetScriptPathTests);
    describe("getProgrammingDir", registerGetProgrammingDirTests);
    describe("executeGit", registerExecuteGitTests);
    describe("createRepoWithOneCommittedFile", registerCreateRepoWithOneCommittedFileTests);
    describe("getLastStdoutLine", registerGetLastStdoutLineTests);
}

if (import.meta.main) {
    main();
}
