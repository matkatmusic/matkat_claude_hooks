// The swap adds the active diagram walks of the old chat to its handoff file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { computeShowCommand, getWalkerStateDirectory } from "../../diagramWalker/walkDiagramTestHelpers.ts";
import { executeShellCommand } from "../../diagramWalker/walkRunFolderTestHelpers.ts";
import { getSessionId } from "./chatTestHelpers.ts";
import { addActiveWalksToHandoffFile } from "./handoffActiveWalks.ts";
import { createProjectRoot, readHandoffFile, startWalkInOtherRepo, writeHandoffFile, writeRunFile } from "./handoffActiveWalksTestHelpers.ts";

test("test_a_handoff_file_gets_the_active_walk_with_its_three_fields", () => {
    // Scenario: the old chat has one unfinished walk.
    const projectRoot = createProjectRoot();
    const runFilePath = writeRunFile(projectRoot, "alpha", getSessionId(), false);
    const handoffFilePath = writeHandoffFile(projectRoot, {});
    addActiveWalksToHandoffFile(handoffFilePath, [`${projectRoot}/.idleState`], getSessionId());
    assert.deepEqual(readHandoffFile(handoffFilePath).activeWalks, [{ runFilePath, diagramPath: "/diagrams/alpha.mmd", currentBlockId: "B_alpha", showCommand: computeShowCommand(projectRoot, "alpha") }]);
});

test("test_a_handoff_file_of_a_chat_with_no_walk_gets_an_empty_list", () => {
    // Scenario: the old chat has no walk.
    const projectRoot = createProjectRoot();
    const handoffFilePath = writeHandoffFile(projectRoot, {});
    addActiveWalksToHandoffFile(handoffFilePath, [`${projectRoot}/.idleState`], getSessionId());
    assert.deepEqual(readHandoffFile(handoffFilePath).activeWalks, []);
});

test("test_the_other_fields_of_the_handoff_file_do_not_change", () => {
    // Scenario: the handoff file already holds fields.
    const projectRoot = createProjectRoot();
    const handoff = { version: 2, work: ["one"], nested: { key: "value" } };
    const handoffFilePath = writeHandoffFile(projectRoot, handoff);
    addActiveWalksToHandoffFile(handoffFilePath, [`${projectRoot}/.idleState`], getSessionId());
    assert.deepEqual({ ...readHandoffFile(handoffFilePath), activeWalks: undefined }, { ...handoff, activeWalks: undefined });
});

test("test_a_handoff_file_that_is_not_json_throws", () => {
    // Scenario: the handoff file is broken.
    const projectRoot = createProjectRoot();
    const handoffFilePath = writeHandoffFile(projectRoot, {});
    writeFileSync(handoffFilePath, "not json");
    function addToBrokenFile() {
        addActiveWalksToHandoffFile(handoffFilePath, [`${projectRoot}/.idleState`], getSessionId());
    }
    assert.throws(addToBrokenFile);
});

test("test_a_worktree_team_finds_the_walk_in_the_project_root_folder", () => {
    // Scenario: the walk is in the project root and the handoff file is in the worktree folder.
    const projectRoot = createProjectRoot();
    const worktreeRoot = createProjectRoot();
    const runFilePath = writeRunFile(projectRoot, "alpha", getSessionId(), false);
    const handoffFilePath = writeHandoffFile(worktreeRoot, {});
    addActiveWalksToHandoffFile(handoffFilePath, [`${projectRoot}/.idleState`, `${worktreeRoot}/.idleState`], getSessionId());
    assert.deepEqual(readHandoffFile(handoffFilePath).activeWalks, [{ runFilePath, diagramPath: "/diagrams/alpha.mmd", currentBlockId: "B_alpha", showCommand: computeShowCommand(projectRoot, "alpha") }]);
});

test("test_a_walk_in_another_repo_than_the_chat_root_is_an_active_walk_with_a_show_command_that_works", { timeout: 60000 }, () => {
    // Scenario: the chat runs in the first folder, and its walk was started with --cwd of a second repo.
    const chatRoot = createProjectRoot();
    const sessionId = randomUUID();
    const { runFilePath } = startWalkInOtherRepo(chatRoot, sessionId);
    const handoffFilePath = writeHandoffFile(chatRoot, {});
    addActiveWalksToHandoffFile(handoffFilePath, [`${chatRoot}/.idleState`], sessionId, getWalkerStateDirectory());
    const activeWalks = readHandoffFile(handoffFilePath).activeWalks as { runFilePath: string; showCommand: string }[];
    assert.deepEqual([activeWalks.length, activeWalks[0].runFilePath], [1, runFilePath]);
    const show = executeShellCommand(activeWalks[0].showCommand, createProjectRoot(), sessionId);
    assert.match(show.stdout, /block: B_WORK/);
});

test("test_a_walk_that_the_chat_root_and_the_run_file_list_both_find_is_one_active_walk", { timeout: 60000 }, () => {
    // Scenario: the walk runs in the repo of the chat itself.
    const sessionId = randomUUID();
    const chatRoot = createProjectRoot();
    const { runFilePath } = startWalkInOtherRepo(chatRoot, sessionId);
    const repoRoot = dirname(dirname(dirname(runFilePath)));
    const handoffFilePath = writeHandoffFile(repoRoot, {});
    addActiveWalksToHandoffFile(handoffFilePath, [`${repoRoot}/.idleState`], sessionId, getWalkerStateDirectory());
    assert.equal((readHandoffFile(handoffFilePath).activeWalks as unknown[]).length, 1);
});

test("test_a_listed_run_file_that_was_removed_is_left_out_of_the_handoff_file", { timeout: 60000 }, () => {
    // Scenario: the second repo (a worktree) was removed after the walk started.
    const chatRoot = createProjectRoot();
    const sessionId = randomUUID();
    const { repoFolder } = startWalkInOtherRepo(chatRoot, sessionId);
    rmSync(repoFolder, { recursive: true });
    const handoffFilePath = writeHandoffFile(chatRoot, {});
    addActiveWalksToHandoffFile(handoffFilePath, [`${chatRoot}/.idleState`], sessionId, getWalkerStateDirectory());
    assert.deepEqual(readHandoffFile(handoffFilePath).activeWalks, []);
});

test("test_a_walk_of_the_same_chat_in_each_root_gives_both_walks_in_order", () => {
    // Scenario: the chat has one walk in each of the two roots.
    const projectRoot = createProjectRoot();
    const worktreeRoot = createProjectRoot();
    const projectRunFilePath = writeRunFile(projectRoot, "alpha", getSessionId(), false);
    const worktreeRunFilePath = writeRunFile(worktreeRoot, "beta", getSessionId(), false);
    const handoffFilePath = writeHandoffFile(worktreeRoot, {});
    addActiveWalksToHandoffFile(handoffFilePath, [`${projectRoot}/.idleState`, `${worktreeRoot}/.idleState`], getSessionId());
    const runFilePaths = [];
    for (const activeWalk of readHandoffFile(handoffFilePath).activeWalks as { runFilePath: string }[])
        runFilePaths.push(activeWalk.runFilePath);
    assert.deepEqual(runFilePaths, [projectRunFilePath, worktreeRunFilePath]);
});
