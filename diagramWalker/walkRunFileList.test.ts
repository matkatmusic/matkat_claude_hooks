import { test } from "node:test";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { buildAgentDiagramText, buildPromptNote, createGitFolder,createWalkFolder, getTestRunPath, getWalkerStateDirectory } from "./walkDiagramTestHelpers.ts";
import { executeShellCommand, executeWalkerWithCwd, readNextCommandLine } from "./walkRunFolderTestHelpers.ts";
import { getSessionStatePath } from "../shared/sessionState.ts";
import { listActiveWalksOfRunFiles } from "./walkState.ts";
import { listRegisteredRunFiles } from "./walkRunFileList.ts";

test("test_start_puts_the_run_file_in_the_run_file_list_of_the_session", { timeout: 60000 }, () => {
    const { diagramPath, folder, runPath, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const sessionId = randomUUID();
    executeWalkerWithCwd(folder, ["start", diagramPath, walkName, `repoFolder=${folder}`], createGitFolder(), sessionId);
    assert.deepEqual(listRegisteredRunFiles(sessionId, getWalkerStateDirectory()), [runPath]);
});

test("test_a_walk_that_ends_leaves_the_run_file_list_of_the_session", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const sessionId = randomUUID();
    const start = executeWalkerWithCwd(folder, ["start", diagramPath, walkName, `repoFolder=${folder}`], createGitFolder(), sessionId);
    executeShellCommand(readNextCommandLine(start.stdout), createGitFolder(), sessionId);
    assert.deepEqual(listRegisteredRunFiles(sessionId, getWalkerStateDirectory()), []);
});

test("test_each_session_has_only_its_own_walks_in_its_run_file_list", { timeout: 60000 }, () => {
    const firstRepo = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const secondRepo = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const firstSessionId = randomUUID();
    const secondSessionId = randomUUID();
    executeWalkerWithCwd(firstRepo.folder, ["start", firstRepo.diagramPath, "one", `repoFolder=${firstRepo.folder}`], createGitFolder(), firstSessionId);
    executeWalkerWithCwd(secondRepo.folder, ["start", secondRepo.diagramPath, "two", `repoFolder=${secondRepo.folder}`], createGitFolder(), secondSessionId);
    assert.deepEqual(listRegisteredRunFiles(firstSessionId, getWalkerStateDirectory()), [getTestRunPath(firstRepo.folder, "one")]);
    assert.deepEqual(listRegisteredRunFiles(secondSessionId, getWalkerStateDirectory()), [getTestRunPath(secondRepo.folder, "two")]);
});

test("test_a_listed_run_file_that_is_gone_is_not_an_active_walk_and_does_not_throw", () => {
    const missingRunFile = getTestRunPath(createGitFolder(), "gone");
    assert.deepEqual(listActiveWalksOfRunFiles([missingRunFile], randomUUID()), []);
});

test("test_a_run_file_list_that_is_not_json_throws", () => {
    const sessionId = randomUUID();
    writeFileSync(getSessionStatePath(sessionId, getWalkerStateDirectory()), "not json");
    assert.throws(() => listRegisteredRunFiles(sessionId, getWalkerStateDirectory()));
});
