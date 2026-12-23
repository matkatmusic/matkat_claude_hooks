import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildAgentDiagramText, buildPromptNote, createGitFolder,createSubmoduleFolders, createWalkFolder, getTestRunPath } from "./walkDiagramTestHelpers.ts";
import { executeShellCommand, executeWalkerWithCwd, readNextCommandLine, renameFolderWithSpace } from "./walkRunFolderTestHelpers.ts";
import { listActiveWalks, readRunFile } from "./walkState.ts";

test("test_a_walk_started_with_cwd_writes_its_run_file_in_that_repo_and_not_in_the_start_folder", { timeout: 60000 }, () => {
    const { diagramPath, folder, runPath, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const startFolder = createGitFolder();
    const run = executeWalkerWithCwd(folder, ["start", diagramPath, walkName, `repoFolder=${folder}`], startFolder);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(runPath), true);
    assert.equal(existsSync(getTestRunPath(startFolder, walkName)), false);
});

test("test_the_printed_next_command_finds_the_run_file_from_another_folder", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const startFolder = createGitFolder();
    const start = executeWalkerWithCwd(folder, ["start", diagramPath, walkName, `repoFolder=${folder}`], startFolder);
    const next = executeShellCommand(readNextCommandLine(start.stdout), startFolder);
    assert.equal(next.status, 0, next.stderr);
    assert.match(next.stdout, /end: complete/);
});

test("test_the_printed_next_command_works_for_a_repo_path_with_a_space", { timeout: 60000 }, () => {
    const walkFolder = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const spacedFolder = renameFolderWithSpace(walkFolder.folder);
    const startFolder = createGitFolder();
    const start = executeWalkerWithCwd(spacedFolder, ["start", join(spacedFolder, "test.mmd"), walkFolder.walkName, `repoFolder=${spacedFolder}`], startFolder);
    assert.equal(start.status, 0, start.stderr);
    const next = executeShellCommand(readNextCommandLine(start.stdout), startFolder);
    assert.equal(next.status, 0, next.stderr);
    assert.match(next.stdout, /end: complete/);
});

test("test_a_walk_name_in_two_repos_keeps_two_run_files_and_the_printed_command_finds_its_own_repo", { timeout: 60000 }, () => {
    const firstRepo = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const secondRepo = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const startFolder = createGitFolder();
    const firstStart = executeWalkerWithCwd(firstRepo.folder, ["start", firstRepo.diagramPath, "same", `repoFolder=${firstRepo.folder}`], startFolder);
    executeWalkerWithCwd(secondRepo.folder, ["start", secondRepo.diagramPath, "same", `repoFolder=${secondRepo.folder}`], startFolder);
    const next = executeShellCommand(readNextCommandLine(firstStart.stdout), secondRepo.folder);
    assert.equal(next.status, 0, next.stderr);
    assert.equal(readRunFile(getTestRunPath(firstRepo.folder, "same"))[0].isEnded, true);
    assert.equal(readRunFile(getTestRunPath(secondRepo.folder, "same"))[0].isEnded, false);
});

test("test_the_show_command_of_an_active_walk_works_from_another_folder", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const startFolder = createGitFolder();
    executeWalkerWithCwd(folder, ["start", diagramPath, walkName, `repoFolder=${folder}`], startFolder);
    const [activeWalk] = listActiveWalks(folder, "test-session");
    const show = executeShellCommand(activeWalk.showCommand, startFolder);
    assert.equal(show.status, 0, show.stderr);
    assert.match(show.stdout, /block: B_WORK/);
});

test("test_a_walk_started_inside_a_submodule_prints_a_next_command_with_the_superproject_folder", { timeout: 60000 }, () => {
    const { superFolder, submoduleFolder } = createSubmoduleFolders();
    const diagramPath = join(superFolder, "test.mmd");
    writeFileSync(diagramPath, buildAgentDiagramText(buildPromptNote("Fix")));
    const start = executeWalkerWithCwd(submoduleFolder, ["start", diagramPath, "subWalk", `repoFolder=${superFolder}`], createGitFolder());
    assert.equal(start.status, 0, start.stderr);
    assert.match(readNextCommandLine(start.stdout), new RegExp(`--cwd=${superFolder} `));
    assert.equal(existsSync(getTestRunPath(superFolder, "subWalk")), true);
});
