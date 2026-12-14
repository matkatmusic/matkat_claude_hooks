// A new run closes what a stopped run left. removeProgramAnswers is a new run's first step.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, rmSync } from "node:fs";
import { removeProgramAnswers } from "./fixWorkflowFolder.ts";
// import { executeStartLap } from "./startLapScriptTestHelpers.ts";
import { listLapTestFields } from "./submoduleTests.ts";
import { containsProcess, createSubmoduleSource, createTmuxFolderWithServer } from "./submoduleTestsTestHelpers.ts";

test("test_a_new_run_with_no_list_file_does_nothing", () => {
    const repo = createSubmoduleSource({});
    removeProgramAnswers(repo);
    assert.deepEqual(listLapTestFields("fix", repo), {});
});

test("test_a_new_run_accepts_listed_folders_that_are_gone", () => {
    const repo = createSubmoduleSource({});
    const { folder } = createTmuxFolderWithServer(repo);
    listLapTestFields("fix", repo);
    rmSync(folder, { recursive: true, force: true });
    removeProgramAnswers(repo);
    assert.deepEqual(listLapTestFields("fix", repo), {});
});

test("test_a_new_run_closes_a_live_server_that_a_stopped_run_left", () => {
    const repo = createSubmoduleSource({});
    const { folder, serverId } = createTmuxFolderWithServer(repo);
    removeProgramAnswers(repo);
    listLapTestFields("fix", repo);
    assert.deepEqual([existsSync(folder), containsProcess(serverId)], [false, false]);
});

test("test_a_new_run_removes_a_folder_with_a_dead_socket_that_a_stopped_run_left", () => {
    const repo = createSubmoduleSource({});
    const { folder, serverId } = createTmuxFolderWithServer(repo);
    process.kill(serverId, "SIGKILL");
    removeProgramAnswers(repo);
    listLapTestFields("fix", repo);
    assert.equal(existsSync(folder), false);
});

// startLap.ts is turned off. startSketchLap.test.ts checks that a lap closes the tmux folders.
// test("test_the_first_start_lap_of_a_new_run_closes_the_left_server", { timeout: 120000 }, () => {
//     const repo = createSubmoduleSource({});
//     const { folder, serverId } = createTmuxFolderWithServer(repo);
//     removeProgramAnswers(repo);
//     executeStartLap(repo);
//     assert.deepEqual([existsSync(folder), containsProcess(serverId)], [false, false]);
// });
