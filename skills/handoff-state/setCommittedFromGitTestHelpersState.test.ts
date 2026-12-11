import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createProject, getSessionId, readState, writeStateFile } from "./setCommittedFromGitTestHelpers.ts";

// function createEmptyFolder(): string {
//     return mkdtempSync(`${tmpdir()}/handoff-state-helpers-test-`);
// }

// function assertWriteStateFileReturnsAPathInTheIdleStateFolder(): void {
//     // make a project
//     const root = createProject();
//     // write a state file
//     const path = writeStateFile(root, ["a.ts"]);
//     // the path names the stamped file inside .idleState
//     assert.equal(path, `${root}/.idleState/2026-11-05-1000-abcdef12.json`);
// }

// function assertWriteStateFileWritesOneNotCommittedDoneItemWithTheFiles(): void {
//     // make a project
//     const root = createProject();
//     // write a state file for two files
//     const path = writeStateFile(root, ["a.ts", "b.ts"]);
//     // the file holds one done item with those files and isCommitted false
//     const written = JSON.parse(readFileSync(path, "utf8"));
//     assert.deepEqual(written.done, [{ item: "the work", files: ["a.ts", "b.ts"], isCommitted: false }]);
// }

// function assertWriteStateFileWritesVersionTwoAndTheSessionId(): void {
//     // make a project
//     const root = createProject();
//     // write a state file
//     const path = writeStateFile(root, []);
//     // the file holds version 2 and the session id
//     const written = JSON.parse(readFileSync(path, "utf8"));
//     assert.deepEqual([written.version, written.sessionId], [2, getSessionId()]);
// }

// function assertWriteStateFileWritesAnEmptyFileListForNoFiles(): void {
//     // make a project
//     const root = createProject();
//     // write a state file for no files
//     const path = writeStateFile(root, []);
//     // the done item holds an empty file list
//     const written = JSON.parse(readFileSync(path, "utf8"));
//     assert.deepEqual(written.done[0].files, []);
// }

// function assertReadStateReturnsTheParsedFile(): void {
//     // a JSON file
//     const path = `${createEmptyFolder()}/state.json`;
//     writeFileSync(path, JSON.stringify({ version: 2, sessionId: "x", done: [] }));
//     // read it as a state
//     const state = readState(path);
//     // the state holds the values of the file
//     assert.deepEqual(state, { version: 2, sessionId: "x", done: [] });
// }

// function assertReadStateThrowsForAMissingFile(): void {
//     // a path with no file
//     const path = `${createEmptyFolder()}/missing.json`;
//     function readMissingState(): void {
//         readState(path);
//     }
//     // reading it throws the error of the missing file
//     assert.throws(readMissingState, /ENOENT/);
// }

// function assertReadStateThrowsForTextThatIsNotJson(): void {
//     // a file that holds text that is not JSON
//     const path = `${createEmptyFolder()}/state.json`;
//     writeFileSync(path, "not json");
//     function readBrokenState(): void {
//         readState(path);
//     }
//     // reading it throws a syntax error
//     assert.throws(readBrokenState, SyntaxError);
// }

// function main(): void {
//     test("test_writeStateFile_returns_a_path_in_the_idle_state_folder", assertWriteStateFileReturnsAPathInTheIdleStateFolder);
//     test("test_writeStateFile_writes_one_not_committed_done_item_with_the_files", assertWriteStateFileWritesOneNotCommittedDoneItemWithTheFiles);
//     test("test_writeStateFile_writes_version_two_and_the_session_id", assertWriteStateFileWritesVersionTwoAndTheSessionId);
//     test("test_writeStateFile_writes_an_empty_file_list_for_no_files", assertWriteStateFileWritesAnEmptyFileListForNoFiles);
//     test("test_readState_returns_the_parsed_file", assertReadStateReturnsTheParsedFile);
//     test("test_readState_throws_for_a_missing_file", assertReadStateThrowsForAMissingFile);
//     test("test_readState_throws_for_text_that_is_not_json", assertReadStateThrowsForTextThatIsNotJson);
// }

// if (import.meta.main) {
//     main();
// }
