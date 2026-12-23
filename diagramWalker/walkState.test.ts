import { test } from "node:test";
import { strict as assert } from "node:assert";
import { dirname, join } from "node:path";
import { computeShowCommand, createWalkFolder, createGitFolder, buildAgentDiagramText, buildPromptNote, listFileNames,writeTestRunFile } from "./walkDiagramTestHelpers.ts";
import { createWalkState, listActiveWalks, readRunFile, writeRunFile } from "./walkState.ts";

test("test_walk_state_starts_with_no_saved_value_no_list_and_no_visit", () => {
    const state = createWalkState("/d.mmd", "B_START");
    assert.deepEqual(state, { diagramPath: "/d.mmd", currentBlock: "B_START", savedValues: {}, seenLists: {}, visitCounts: {} });
});

test("test_run_file_reads_back_the_array_that_it_wrote", () => {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("x")));
    const state = createWalkState("/d.mmd", "B_START");
    state.savedValues.items = ["a", "b"];
    state.visitCounts.Q_A = 2;
    const runFile = [{ ...state, sessionId: "session-one", isEnded: false }, createWalkState("/e.mmd", "B_START")];
    writeRunFile(join(folder, "state-run.json"), runFile);
    assert.deepEqual(readRunFile(join(folder, "state-run.json")), runFile);
});

test("test_run_file_write_leaves_no_temporary_file_beside_the_run_file", () => {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("x")));
    const runPath = join(folder, "state-run.json");
    writeRunFile(runPath, [createWalkState("/d.mmd", "B_START")]);
    writeRunFile(runPath, [createWalkState("/e.mmd", "B_START")]);
    assert.deepEqual(listFileNames(dirname(runPath), "state-run"), ["state-run.json"]);
});

test("test_listActiveWalks_returns_the_unfinished_walk_of_the_same_session_id", () => {
    // One unfinished walk of session one is in the folder.
    const projectRoot = createGitFolder();
    const runFilePath = writeTestRunFile(projectRoot, "walkA", "session-one", false);
    // Ask for the walks of session one.
    const walks = listActiveWalks(projectRoot, "session-one");
    // The answer is that one walk, with its run file, diagram and current block.
    assert.deepEqual(walks, [{ runFilePath, diagramPath: "/walkA.mmd", currentBlockId: "B_START", showCommand: computeShowCommand(projectRoot, "walkA") }]);
});

test("test_listActiveWalks_gives_the_diagram_and_block_of_the_last_state_for_a_walk_inside_a_call", () => {
    // A run file holds two states: the caller, and the called diagram.
    const projectRoot = createGitFolder();
    const runFilePath = writeTestRunFile(projectRoot, "walkA", "session-one", false);
    const caller = { ...createWalkState("/walkA.mmd", "B_CALL"), sessionId: "session-one", isEnded: false };
    writeRunFile(runFilePath, [caller, createWalkState("/callee.mmd", "B_INNER")]);
    // The answer names the called diagram and its current block.
    assert.deepEqual(listActiveWalks(projectRoot, "session-one"), [{ runFilePath, diagramPath: "/callee.mmd", currentBlockId: "B_INNER", showCommand: computeShowCommand(projectRoot, "walkA") }]);
});

test("test_listActiveWalks_does_not_return_the_walk_of_another_session_id", () => {
    // One unfinished walk of session one is in the folder.
    const projectRoot = createGitFolder();
    writeTestRunFile(projectRoot, "walkA", "session-one", false);
    // Ask for the walks of session two: the list is empty.
    assert.deepEqual(listActiveWalks(projectRoot, "session-two"), []);
});

test("test_listActiveWalks_does_not_return_an_ended_walk", () => {
    // One ended walk of session one is in the folder.
    const projectRoot = createGitFolder();
    writeTestRunFile(projectRoot, "walkA", "session-one", true);
    // Ask for the walks of session one: the list is empty.
    assert.deepEqual(listActiveWalks(projectRoot, "session-one"), []);
});

test("test_listActiveWalks_returns_two_unfinished_walks_of_one_session_id", () => {
    // Two unfinished walks of session one are in the folder.
    const projectRoot = createGitFolder();
    const firstRunFilePath = writeTestRunFile(projectRoot, "walkA", "session-one", false);
    const secondRunFilePath = writeTestRunFile(projectRoot, "walkB", "session-one", false);
    // Ask for the walks of session one: both come back, in file name order.
    const walks = listActiveWalks(projectRoot, "session-one");
    assert.deepEqual(walks, [
        { runFilePath: firstRunFilePath, diagramPath: "/walkA.mmd", currentBlockId: "B_START", showCommand: computeShowCommand(projectRoot, "walkA") },
        { runFilePath: secondRunFilePath, diagramPath: "/walkB.mmd", currentBlockId: "B_START", showCommand: computeShowCommand(projectRoot, "walkB") },
    ]);
});

test("test_listActiveWalks_gives_an_empty_list_for_a_missing_folder", () => {
    // The project root has no .claude_hooks folder.
    const projectRoot = createGitFolder();
    // Ask for the walks: the list is empty.
    assert.deepEqual(listActiveWalks(projectRoot, "session-one"), []);
});
