import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, rmSync } from "node:fs";
import { listLapTestFields, listSubmoduleTests } from "./submoduleTests.ts";
// import { createRepoWithChangedSubmodule, executeCloseProgram, executeShellLine,formatPackageText, containsProcess, readTmuxFolder, readTmuxServerId } from "./submoduleTestsTestHelpers.ts";
import { createFakeTmuxOfSlowServer, createRepoWithChangedSubmodule, createTmuxFolderWithSocketFile, executeCloseProgram, executeShellLine, executeWithProgramFolderFirst, formatPackageText, containsProcess, readTmuxFolder, readTmuxServerId } from "./submoduleTestsTestHelpers.ts";
import { removeTmuxFolder } from "./tmuxFolders.ts";

test("test_the_last_test_line_closes_the_server_and_removes_the_folder", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    const lines = listSubmoduleTests(repo).testStepLines;
    assert.equal(executeShellLine(lines[1], repo), 0);
    const serverId = readTmuxServerId(readTmuxFolder(lines));
    assert.equal(executeShellLine(lines.at(-1)!, repo), 0);
    assert.deepEqual([existsSync(readTmuxFolder(lines)), containsProcess(serverId)], [false, false]);
});

test("test_the_next_lap_closes_a_live_server_that_an_earlier_lap_left", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    const lines = listSubmoduleTests(repo).testStepLines;
    executeShellLine(lines[1], repo);
    const serverId = readTmuxServerId(readTmuxFolder(lines));
    listLapTestFields("fix", repo);
    assert.deepEqual([existsSync(readTmuxFolder(lines)), containsProcess(serverId)], [false, false]);
});

test("test_the_next_lap_closes_a_second_server_of_the_same_folder", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    const lines = listSubmoduleTests(repo).testStepLines;
    executeShellLine(lines[1].replace("tmux new-session", "tmux -L second new-session"), repo);
    const serverId = readTmuxServerId(readTmuxFolder(lines), "second");
    listLapTestFields("fix", repo);
    assert.equal(containsProcess(serverId), false);
});

test("test_the_close_waits_until_the_server_process_has_exited", () => {
    // a fake tmux answers with a server id of a process that ends 0.5 seconds later, and kill-server returns at once
    const { binFolder, serverId } = createFakeTmuxOfSlowServer();
    const folder = createTmuxFolderWithSocketFile();
    // the close of the folder runs with the fake tmux first on the path
    executeWithProgramFolderFirst(binFolder, removeTmuxFolder.bind(undefined, folder));
    // the server process is gone when the close returns
    assert.equal(containsProcess(serverId), false);
    rmSync(binFolder, { recursive: true });
});

test("test_the_next_lap_removes_a_folder_with_a_dead_server_socket", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    const lines = listSubmoduleTests(repo).testStepLines;
    executeShellLine(lines[1], repo);
    process.kill(readTmuxServerId(readTmuxFolder(lines)), "SIGKILL");
    listLapTestFields("fix", repo);
    assert.equal(existsSync(readTmuxFolder(lines)), false);
});

test("test_a_lap_with_no_earlier_folder_does_nothing", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    assert.deepEqual(listLapTestFields("fix", repo), {});
});

test("test_a_lap_accepts_an_earlier_folder_that_is_already_gone", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    rmSync(readTmuxFolder(listSubmoduleTests(repo).testStepLines), { recursive: true });
    assert.deepEqual(listLapTestFields("fix", repo), {});
});

test("test_the_folder_of_a_run_in_another_repo_stays", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    const otherRepo = createRepoWithChangedSubmodule(formatPackageText("true"));
    const otherLines = listSubmoduleTests(otherRepo).testStepLines;
    executeShellLine(otherLines[1], otherRepo);
    listLapTestFields("fix", repo);
    const serverId = readTmuxServerId(readTmuxFolder(otherLines));
    assert.equal(containsProcess(serverId), true);
    removeTmuxFolder(readTmuxFolder(otherLines));
});

// Out of use: a new run closes what an earlier run in the same repo left. See tmuxFoldersNewRun.test.ts.
// test("test_the_folder_of_an_earlier_run_in_the_same_repo_stays", () => {
//     const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
//     const folder = readTmuxFolder(listSubmoduleTests(repo).testStepLines);
//     removeProgramAnswers(repo);
//     listLapTestFields("fix", repo);
//     assert.equal(existsSync(folder), true);
//     removeTmuxFolder(folder);
// });

test("test_no_test_line_runs_after_the_folder_is_removed", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("touch ran-the-test"));
    const lines = listSubmoduleTests(repo).testStepLines;
    removeTmuxFolder(readTmuxFolder(lines));
    assert.notEqual(executeShellLine(lines[2], repo), 0);
    assert.equal(existsSync(`${repo}/lib/ran-the-test`), false);
});

test("test_the_end_program_closes_the_server_that_the_last_lap_left", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    const lines = listSubmoduleTests(repo).testStepLines;
    executeShellLine(lines[1], repo);
    const serverId = readTmuxServerId(readTmuxFolder(lines));
    assert.equal(executeCloseProgram(repo), "{}\n");
    assert.deepEqual([existsSync(readTmuxFolder(lines)), containsProcess(serverId)], [false, false]);
});

test("test_the_end_program_accepts_a_missing_list_file", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    assert.equal(executeCloseProgram(repo), "{}\n");
});

test("test_the_end_program_accepts_a_listed_folder_that_is_already_gone", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    rmSync(readTmuxFolder(listSubmoduleTests(repo).testStepLines), { recursive: true });
    assert.equal(executeCloseProgram(repo), "{}\n");
});

test("test_the_close_program_refuses_a_folder_that_the_test_step_did_not_make", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("true"));
    assert.throws(removeTmuxFolder.bind(undefined, repo));
    assert.equal(existsSync(repo), true);
});
