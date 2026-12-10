import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getSessionId,createTemporaryFolder, executeInBun } from "./chatTestHelpers.ts";
import { listHandoffFilesInDirectories, buildHandoffFilePath, listHandoffFiles } from "./chatSwap.ts";

function test_listHandoffFilesInDirectories_returns_the_files_of_the_session_from_each_folder() {
    // Scenario: list session files from each folder. Step 1: make two folders, each with two files.
    const firstFolder = createTemporaryFolder();
    const secondFolder = createTemporaryFolder();
    for (const folder of [firstFolder, secondFolder]) {
        writeFileSync(`${folder}/2026-01-01-0000-abcdefgh.json`, "{}");
        writeFileSync(`${folder}/2026-01-01-0000-zzzzzzzz.json`, "{}");
    }
    // Step 2: list the files of session abcdefgh-0000 from both folders.
    const handoffFiles = listHandoffFilesInDirectories([firstFolder, secondFolder], getSessionId());
    // Step 3: the result is the two abcdefgh paths, first folder first.
    assert.deepEqual(handoffFiles, [`${firstFolder}/2026-01-01-0000-abcdefgh.json`, `${secondFolder}/2026-01-01-0000-abcdefgh.json`]);
}
test("test_listHandoffFilesInDirectories_returns_the_files_of_the_session_from_each_folder", test_listHandoffFilesInDirectories_returns_the_files_of_the_session_from_each_folder);

function test_listHandoffFilesInDirectories_skips_a_missing_folder() {
    // Scenario: a missing folder gives no files. Step 1: make one real folder and one missing folder name.
    const realFolder = createTemporaryFolder();
    writeFileSync(`${realFolder}/2026-01-01-0000-abcdefgh.json`, "{}");
    const missingFolder = join(createTemporaryFolder(), "missing");
    // Step 2: list the files from both folders.
    const handoffFiles = listHandoffFilesInDirectories([missingFolder, realFolder], getSessionId());
    // Step 3: the result is the file of the real folder only.
    assert.deepEqual(handoffFiles, [`${realFolder}/2026-01-01-0000-abcdefgh.json`]);
}
test("test_listHandoffFilesInDirectories_skips_a_missing_folder", test_listHandoffFilesInDirectories_skips_a_missing_folder);

function test_waitForNewHandoffFile_returns_the_file_that_is_not_in_the_first_list() {
    // Scenario: the wait returns the new file. Step 1: make a folder with old and new files.
    const idleFolder = createTemporaryFolder();
    const oldFile = `${idleFolder}/2026-01-01-0000-abcdefgh.json`;
    const newFile = `${idleFolder}/2026-01-02-0000-abcdefgh.json`;
    writeFileSync(oldFile, "{}");
    writeFileSync(newFile, "{}");
    // Step 2: wait for a new file in a child process.
    const code = `import { waitForNewHandoffFile } from "./shared/chatSwap.ts"; console.log(JSON.stringify(waitForNewHandoffFile([${JSON.stringify(idleFolder)}], ${JSON.stringify(getSessionId())}, [${JSON.stringify(oldFile)}], "test chat", 30)));`;
    const wait = executeInBun(code);
    // Step 3: the call succeeds and the result is the new path.
    assert.equal(wait.status, 0, wait.stderr);
    assert.equal(JSON.parse(wait.stdout.trim()), newFile);
}
test("test_waitForNewHandoffFile_returns_the_file_that_is_not_in_the_first_list", test_waitForNewHandoffFile_returns_the_file_that_is_not_in_the_first_list);

function test_waitForNewHandoffFile_throws_when_no_new_file_appears_in_time() {
    // Scenario: no new file appears, wait 0 seconds. Step 1: make a folder with one file.
    const idleFolder = createTemporaryFolder();
    const onlyFile = `${idleFolder}/2026-01-01-0000-abcdefgh.json`;
    writeFileSync(onlyFile, "{}");
    // Step 2: wait for a new file with a wait of 0 seconds, in a child process.
    const code = `import { waitForNewHandoffFile } from "./shared/chatSwap.ts"; waitForNewHandoffFile([${JSON.stringify(idleFolder)}], ${JSON.stringify(getSessionId())}, [${JSON.stringify(onlyFile)}], "test chat", 0);`;
    const wait = executeInBun(code);
    // Step 3: the call fails with the error that names the missing handoff file.
    assert.notEqual(wait.status, 0);
    assert.match(wait.stderr, /did not write a handoff file/);
}
test("test_waitForNewHandoffFile_throws_when_no_new_file_appears_in_time", test_waitForNewHandoffFile_throws_when_no_new_file_appears_in_time);

function test_buildHandoffFilePath_gives_the_folder_the_local_stamp_and_the_first_8_characters_of_the_session_id() {
    // Scenario: the path holds folder, time stamp, and short session id. Step 1: pick local time 2026-11-18 09:07.
    const now = new Date(2026, 10, 18, 9, 7);
    // Step 2: build the handoff file path for session abcdefgh-0000.
    const handoffFilePath = buildHandoffFilePath("/idle", getSessionId(), now);
    // Step 3: the path has the folder, the zero padded stamp, and 8 characters of the session id.
    assert.equal(handoffFilePath, "/idle/2026-11-18-0907-abcdefgh.json");
}
test("test_buildHandoffFilePath_gives_the_folder_the_local_stamp_and_the_first_8_characters_of_the_session_id", test_buildHandoffFilePath_gives_the_folder_the_local_stamp_and_the_first_8_characters_of_the_session_id);

function test_buildHandoffFilePath_path_is_found_by_listHandoffFiles() {
    // Scenario: a file at the built path is listed. Step 1: build a path in an empty folder.
    const idleFolder = createTemporaryFolder();
    const handoffFilePath = buildHandoffFilePath(idleFolder, getSessionId(), new Date(2026, 10, 18, 9, 7));
    // Step 2: make the file.
    writeFileSync(handoffFilePath, "{}");
    // Step 3: list the files of the session.
    const handoffFiles = listHandoffFiles(idleFolder, getSessionId());
    // Step 4: the built path is the only file in the list.
    assert.deepEqual(handoffFiles, [handoffFilePath]);
}
test("test_buildHandoffFilePath_path_is_found_by_listHandoffFiles", test_buildHandoffFilePath_path_is_found_by_listHandoffFiles);

function test_getGitRootOfWorkDirectory_throws_outside_a_git_repository() {
    // Scenario: a folder outside a git repository makes the call fail. Step 1: make such a folder.
    const testFolder = createTemporaryFolder();
    const gitCheck = spawnSync("git", ["-C", testFolder, "rev-parse"], { encoding: "utf8" });
    assert.notEqual(gitCheck.status, 0);
    // Step 2: ask getGitRootOfWorkDirectory for that folder, in a child process.
    const code = `import { getGitRootOfWorkDirectory } from "./shared/chatSwap.ts"; getGitRootOfWorkDirectory(${JSON.stringify(testFolder)});`;
    const rootCall = executeInBun(code);
    // Step 3: the call fails with the must start inside a git repository error.
    assert.notEqual(rootCall.status, 0);
    assert.match(rootCall.stderr, /must start inside a git repository/);
}
test("test_getGitRootOfWorkDirectory_throws_outside_a_git_repository", test_getGitRootOfWorkDirectory_throws_outside_a_git_repository);

function test_getGitRootOfWorkDirectory_returns_the_root_of_a_git_repository() {
    // Scenario: a sub folder gives back the repository root. Step 1: make a folder and start a repository.
    const testFolder = createTemporaryFolder();
    const gitInit = spawnSync("git", ["init", "-q"], { cwd: testFolder, encoding: "utf8" });
    assert.equal(gitInit.status, 0, gitInit.stderr);
    // Step 2: make a sub folder inside the repository.
    const subFolder = join(testFolder, "sub");
    mkdirSync(subFolder);
    // Step 3: ask getGitRootOfWorkDirectory for the sub folder, in a child process.
    const code = `import { getGitRootOfWorkDirectory } from "./shared/chatSwap.ts"; console.log(JSON.stringify(getGitRootOfWorkDirectory(${JSON.stringify(subFolder)})));`;
    const rootCall = executeInBun(code);
    // Step 4: the answer is the repository folder, compared by real path because macOS uses /private.
    assert.equal(rootCall.status, 0, rootCall.stderr);
    assert.equal(JSON.parse(rootCall.stdout.trim()), realpathSync(testFolder));
}
test("test_getGitRootOfWorkDirectory_returns_the_root_of_a_git_repository", test_getGitRootOfWorkDirectory_returns_the_root_of_a_git_repository);
