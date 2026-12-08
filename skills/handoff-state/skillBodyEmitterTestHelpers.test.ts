// The test helpers of the /handoff-state skill body do what their names say.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, realpathSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { buildBodyIn, createFolder, createRepo, executeGit, getEmitterPath, getSessionId, getTemplatePath } from "./skillBodyEmitterTestHelpers.ts";

function readGitOutput(folder: string, args: string[]): string {
    const result = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
}

function test_getSessionId_returns_the_fixed_session_id(): void {
    // Call the helper.
    const sessionId = getSessionId();
    // The value is the fixed id of the tests.
    assert.equal(sessionId, "abcdef12-3456-7890-abcd-ef1234567890");
}

function test_getSessionId_returns_the_same_value_on_each_call(): void {
    // Call the helper two times.
    const firstSessionId = getSessionId();
    const secondSessionId = getSessionId();
    // Both values are the same.
    assert.equal(firstSessionId, secondSessionId);
}

function test_getTemplatePath_points_to_an_existing_file(): void {
    // Call the helper.
    const templatePath = getTemplatePath();
    // The path is a file that exists.
    assert.ok(statSync(templatePath).isFile());
}

function test_getTemplatePath_points_to_the_idle_state_template(): void {
    // Call the helper.
    const templatePath = getTemplatePath();
    // The file name is the name of the idle state template.
    assert.equal(basename(templatePath), "idle-state-template.json");
}

function test_getEmitterPath_points_to_an_existing_file(): void {
    // Call the helper.
    const emitterPath = getEmitterPath();
    // The path is a file that exists.
    assert.ok(statSync(emitterPath).isFile());
}

function test_getEmitterPath_points_to_the_skill_body_emitter(): void {
    // Call the helper.
    const emitterPath = getEmitterPath();
    // The file name is the name of the emitter.
    assert.equal(basename(emitterPath), "skillBodyEmitter.ts");
}

function test_createFolder_makes_an_existing_folder(): void {
    // Call the helper.
    const folder = createFolder();
    // The path is a folder that exists.
    assert.ok(statSync(folder).isDirectory());
}

function test_createFolder_makes_an_empty_folder(): void {
    // Call the helper.
    const folder = createFolder();
    // List every entry of the folder, hidden entries too.
    const result = spawnSync("ls", ["-A", folder], { encoding: "utf8" });
    // The folder holds nothing.
    assert.equal(result.stdout, "");
}

function test_createFolder_returns_the_real_path(): void {
    // Call the helper.
    const folder = createFolder();
    // The returned path equals its real path, so it has no link.
    assert.equal(folder, realpathSync(folder));
}

function test_createFolder_name_holds_a_space(): void {
    // Call the helper.
    const folder = createFolder();
    // The folder name holds a space.
    assert.ok(basename(folder).includes(" "));
}

function test_createFolder_makes_a_new_folder_on_each_call(): void {
    // Call the helper two times.
    const firstFolder = createFolder();
    const secondFolder = createFolder();
    // The two paths differ.
    assert.notEqual(firstFolder, secondFolder);
}

function test_executeGit_runs_a_command_in_the_folder(): void {
    // Make an empty folder.
    const folder = createFolder();
    // Run git init in the folder.
    executeGit(folder, ["init", "-q"]);
    // The folder now holds a .git folder.
    assert.ok(existsSync(join(folder, ".git")));
}

function test_executeGit_throws_when_git_fails(): void {
    // Make an empty folder that is not a git repo.
    const folder = createFolder();
    // Run a git command that needs a repo.
    // The helper throws.
    assert.throws(executeGit.bind(undefined, folder, ["rev-parse", "HEAD"]), /failed/);
}

function test_executeGit_error_names_the_arguments(): void {
    // Make an empty folder that is not a git repo.
    const folder = createFolder();
    // Run a git command that needs a repo.
    // The error text holds the arguments.
    assert.throws(executeGit.bind(undefined, folder, ["rev-parse", "HEAD"]), /rev-parse HEAD/);
}

function test_executeGit_throws_for_a_folder_that_does_not_exist(): void {
    // Take a path that does not exist.
    const missingFolder = join(createFolder(), "missing");
    // Run git in that path.
    // The helper throws.
    assert.throws(executeGit.bind(undefined, missingFolder, ["status"]));
}

function test_executeGit_sets_the_commit_author(): void {
    // Make a repo with a commit made through the helper.
    const repo = createRepo();
    // Read the author of the commit.
    const authorName = readGitOutput(repo, ["log", "-1", "--format=%an"]);
    // The author is the test author.
    assert.equal(authorName, "test");
}

function test_createRepo_makes_a_git_repo(): void {
    // Call the helper.
    const repo = createRepo();
    // The folder holds a .git folder.
    assert.ok(existsSync(join(repo, ".git")));
}

function test_createRepo_makes_exactly_one_commit(): void {
    // Call the helper.
    const repo = createRepo();
    // Count the commits.
    const commitCount = readGitOutput(repo, ["rev-list", "--count", "HEAD"]);
    // There is one commit.
    assert.equal(commitCount, "1");
}

function test_createRepo_commit_is_empty(): void {
    // Call the helper.
    const repo = createRepo();
    // List the files of the commit.
    const changedFiles = readGitOutput(repo, ["show", "--name-only", "--format=", "HEAD"]);
    // The commit holds no file.
    assert.equal(changedFiles, "");
}

function test_createRepo_makes_a_new_repo_on_each_call(): void {
    // Call the helper two times.
    const firstRepo = createRepo();
    const secondRepo = createRepo();
    // The two paths differ.
    assert.notEqual(firstRepo, secondRepo);
}

function test_buildBodyIn_uses_the_fixed_stamp(): void {
    // Make a folder that is not a git repo.
    const folder = createFolder();
    // Build the body.
    const body = buildBodyIn(folder);
    // The body holds the stamp of 2026-01-05 at 07:03.
    assert.ok(body.includes("2026-01-05-0703"));
}

function test_buildBodyIn_uses_the_fixed_session_id(): void {
    // Make a folder that is not a git repo.
    const folder = createFolder();
    // Build the body.
    const body = buildBodyIn(folder);
    // The state file name holds the first 8 characters of the session id.
    assert.ok(body.includes(`2026-01-05-0703-${getSessionId().slice(0, 8)}.json`));
}

function test_buildBodyIn_uses_the_folder_as_project_root_when_it_is_not_a_repo(): void {
    // Make a folder that is not a git repo.
    const folder = createFolder();
    // Build the body.
    const body = buildBodyIn(folder);
    // The state file path starts with that folder.
    assert.ok(body.includes(`${folder}/.idleState/2026-01-05-0703-`));
}

function test_buildBodyIn_uses_the_repo_root_as_project_root_for_a_subfolder(): void {
    // Make a repo with a subfolder.
    const repo = createRepo();
    const subfolder = join(repo, "inner");
    mkdirSync(subfolder);
    // Build the body in the subfolder.
    const body = buildBodyIn(subfolder);
    // The state file path starts with the repo root, not with the subfolder.
    assert.ok(body.includes(`${repo}/.idleState/2026-01-05-0703-`));
    assert.ok(!body.includes(`${subfolder}/.idleState`));
}

function test_buildBodyIn_holds_the_template_text(): void {
    // Make a folder that is not a git repo.
    const folder = createFolder();
    // Build the body.
    const body = buildBodyIn(folder);
    // The body holds the section of the template.
    assert.ok(body.includes("## JSON template\n{"));
}

test("test_getSessionId_returns_the_fixed_session_id", test_getSessionId_returns_the_fixed_session_id);
test("test_getSessionId_returns_the_same_value_on_each_call", test_getSessionId_returns_the_same_value_on_each_call);
test("test_getTemplatePath_points_to_an_existing_file", test_getTemplatePath_points_to_an_existing_file);
test("test_getTemplatePath_points_to_the_idle_state_template", test_getTemplatePath_points_to_the_idle_state_template);
test("test_getEmitterPath_points_to_an_existing_file", test_getEmitterPath_points_to_an_existing_file);
test("test_getEmitterPath_points_to_the_skill_body_emitter", test_getEmitterPath_points_to_the_skill_body_emitter);
test("test_createFolder_makes_an_existing_folder", test_createFolder_makes_an_existing_folder);
test("test_createFolder_makes_an_empty_folder", test_createFolder_makes_an_empty_folder);
test("test_createFolder_returns_the_real_path", test_createFolder_returns_the_real_path);
test("test_createFolder_name_holds_a_space", test_createFolder_name_holds_a_space);
test("test_createFolder_makes_a_new_folder_on_each_call", test_createFolder_makes_a_new_folder_on_each_call);
test("test_executeGit_runs_a_command_in_the_folder", test_executeGit_runs_a_command_in_the_folder);
test("test_executeGit_throws_when_git_fails", test_executeGit_throws_when_git_fails);
test("test_executeGit_error_names_the_arguments", test_executeGit_error_names_the_arguments);
test("test_executeGit_throws_for_a_folder_that_does_not_exist", test_executeGit_throws_for_a_folder_that_does_not_exist);
test("test_executeGit_sets_the_commit_author", test_executeGit_sets_the_commit_author);
test("test_createRepo_makes_a_git_repo", test_createRepo_makes_a_git_repo);
test("test_createRepo_makes_exactly_one_commit", test_createRepo_makes_exactly_one_commit);
test("test_createRepo_commit_is_empty", test_createRepo_commit_is_empty);
test("test_createRepo_makes_a_new_repo_on_each_call", test_createRepo_makes_a_new_repo_on_each_call);
test("test_buildBodyIn_uses_the_fixed_stamp", test_buildBodyIn_uses_the_fixed_stamp);
test("test_buildBodyIn_uses_the_fixed_session_id", test_buildBodyIn_uses_the_fixed_session_id);
test("test_buildBodyIn_uses_the_folder_as_project_root_when_it_is_not_a_repo", test_buildBodyIn_uses_the_folder_as_project_root_when_it_is_not_a_repo);
test("test_buildBodyIn_uses_the_repo_root_as_project_root_for_a_subfolder", test_buildBodyIn_uses_the_repo_root_as_project_root_for_a_subfolder);
test("test_buildBodyIn_holds_the_template_text", test_buildBodyIn_holds_the_template_text);
