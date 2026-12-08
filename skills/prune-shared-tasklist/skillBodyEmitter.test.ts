#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createFixture, createGitRepo, parseArgumentsBlock, runEmitter, runGit, writeTask } from "./skillBodyEmitterTestHelpers.ts";

function assertPendingIdsAreListedInNumberOrder(): void {
    // Setup: a task folder with pending 10 and 2, completed 3, in_progress 4.
    const fixture = createFixture();
    // Action: run the emitter.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    // Verification: only pending ids, sorted by number.
    const parsed = parseArgumentsBlock(output);
    assert.deepEqual((parsed.args as Record<string, unknown>).taskIds, ["2", "10"]);
}

function assertJsonBlockHasOnlyScriptPathAndArgs(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    // Verification: the block holds those two keys and no other key.
    const parsed = parseArgumentsBlock(output);
    assert.deepEqual(Object.keys(parsed).sort(), ["args", "scriptPath"]);
}

function assertTextHoldsRealPendingCountAndProposingAgentCount(): void {
    // Setup: 41 pending tasks, so 3 agents propose (41 divided by 20, rounded up).
    const fixture = createFixture();
    const taskFolder = join(fixture.homeFolder, ".claude", "tasks", "fakelist");
    for (let taskNumber = 100; taskNumber < 139; taskNumber++)
        writeTask(taskFolder, String(taskNumber), "pending");
    // Action: run the emitter.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    // Verification: both numbers appear as whole words in the text before the JSON block.
    const textBeforeJsonBlock = output.slice(0, output.indexOf("```json"));
    assert.match(textBeforeJsonBlock, /\b41\b/);
    assert.match(textBeforeJsonBlock, /\b3\b/);
}

function assertNoJsonIsPrintedWhenNoTaskIsPending(): void {
    // Setup: every task is completed.
    const fixture = createFixture();
    const taskFolder = join(fixture.homeFolder, ".claude", "tasks", "fakelist");
    writeTask(taskFolder, "10", "completed");
    writeTask(taskFolder, "2", "completed");
    // Action: run the emitter.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    // Verification: the output holds no JSON block and no braces.
    assert.equal(output.includes("```json"), false);
    assert.equal(output.includes("{"), false);
}

function assertRepoFoldersHoldTopLevelFolderAndSubmoduleFolder(): void {
    // Setup: a repo that has one submodule.
    const fixture = createFixture();
    const submoduleSourceFolder = createGitRepo(fixture.rootFolder, "sub-source");
    runGit(fixture.repoFolder, ["submodule", "add", "-q", submoduleSourceFolder, "vendor/sub"]);
    // Action: run the emitter from a folder inside the repo.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    // Verification: the top-level folder comes first, then the submodule as an absolute path.
    const parsed = parseArgumentsBlock(output);
    assert.deepEqual((parsed.args as Record<string, unknown>).repoFolders, [fixture.repoFolder, join(fixture.repoFolder, "vendor/sub")]);
}

function assertTranscriptFolderAndMemoryFileAreDerivedFromRepoPath(): void {
    // Setup: a repo whose path has dots and slashes.
    const fixture = createFixture();
    // Action: run the emitter.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    // Verification: every character that is not a letter or digit became a dash.
    const parsed = parseArgumentsBlock(output);
    const folderName = fixture.repoFolder.replace(/[^a-zA-Z0-9]/g, "-");
    const expectedTranscriptFolder = join(fixture.homeFolder, ".claude", "projects", folderName);
    assert.equal((parsed.args as Record<string, unknown>).transcriptFolder, expectedTranscriptFolder);
    assert.equal((parsed.args as Record<string, unknown>).memoryFile, join(expectedTranscriptFolder, "memory", "MEMORY.md"));
}

function assertScriptPathPointsAtExistingFile(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    // Verification: the printed script path exists.
    const parsed = parseArgumentsBlock(output);
    assert.equal(existsSync(parsed.scriptPath as string), true);
}

function assertTaskFolderAndClosedByHoldTaskListFolderAndTodaysDate(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    // Verification: the task folder comes from the task list id and closedBy ends in a date.
    const parsed = parseArgumentsBlock(output);
    assert.equal((parsed.args as Record<string, unknown>).taskFolder, join(fixture.homeFolder, ".claude", "tasks", "fakelist"));
    assert.match((parsed.args as Record<string, unknown>).closedBy as string, /^task-list pruning \d{4}-\d{2}-\d{2}$/);
}

function assertTextAfterJsonBlockHoldsListScriptPathsAndClosedBy(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter and cut off everything up to the end of the JSON block.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    const parsed = parseArgumentsBlock(output);
    const closingFenceIndex = output.indexOf("\n```\n");
    const textAfterJsonBlock = output.slice(closingFenceIndex);
    // Verification: the path of the list script and the closedBy value appear in the text.
    assert.equal(textAfterJsonBlock.includes(join(import.meta.dirname, "listTasksClosedByRun.ts")), true);
    assert.equal(textAfterJsonBlock.includes(join(import.meta.dirname, "listTasksClosedByPruning.ts")), true);
    assert.equal(textAfterJsonBlock.includes((parsed.args as Record<string, unknown>).closedBy as string), true);
}

function assertTextAfterJsonBlockHoldsRealTaskFolder(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter and cut off everything up to the end of the JSON block.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    const parsed = parseArgumentsBlock(output);
    const closingFenceIndex = output.indexOf("\n```\n");
    const textAfterJsonBlock = output.slice(closingFenceIndex);
    // Verification: the real task folder from the JSON appears in the text after the block.
    assert.equal(textAfterJsonBlock.includes((parsed.args as Record<string, unknown>).taskFolder as string), true);
}

function assertNoJsonIsPrintedWhenTaskListIdIsUnset(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter with no task list id.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, undefined);
    // Verification: the output holds no JSON block.
    assert.equal(output.includes("```json"), false);
    assert.equal(output.includes("{"), false);
}

function main(): void {
    test("pending ids are listed in number order and other statuses are left out", assertPendingIdsAreListedInNumberOrder);
    test("the JSON block has exactly the keys scriptPath and args", assertJsonBlockHasOnlyScriptPathAndArgs);
    test("the text holds the real pending count and the real number of proposing agents", assertTextHoldsRealPendingCountAndProposingAgentCount);
    test("no JSON is printed when the task folder has no pending task", assertNoJsonIsPrintedWhenNoTaskIsPending);
    test("repoFolders holds the repo top-level folder and a submodule folder", assertRepoFoldersHoldTopLevelFolderAndSubmoduleFolder);
    test("transcriptFolder and memoryFile are derived from the repo path", assertTranscriptFolderAndMemoryFileAreDerivedFromRepoPath);
    test("scriptPath points at an existing file", assertScriptPathPointsAtExistingFile);
    test("taskFolder and closedBy hold the task list folder and today's date", assertTaskFolderAndClosedByHoldTaskListFolderAndTodaysDate);
    test("the text after the JSON block holds the real listTasksClosedByRun path and closedBy value", assertTextAfterJsonBlockHoldsListScriptPathsAndClosedBy);
    test("the text after the JSON block holds the real taskFolder value", assertTextAfterJsonBlockHoldsRealTaskFolder);
    test("no JSON is printed when CLAUDE_CODE_TASK_LIST_ID is unset", assertNoJsonIsPrintedWhenTaskListIdIsUnset);
}

if (import.meta.main) {
    main();
}
