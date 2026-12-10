import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseWorktreePaths } from "./skillBodyEmitter.ts";
import { createFixture, executeEmitter, parseJsonBlock } from "./skillBodyEmitterFixture.ts";

function assertParseWorktreePathsReturnsThePathOfEveryWorktreeLine(): void {
    // Setup: porcelain text with two worktrees.
    const porcelainText = "worktree /a/main\nHEAD abc\nbranch refs/heads/main\n\nworktree /a/side tree\nHEAD def\ndetached\n";
    // Action and verification: both paths come back, spaces kept.
    assert.deepEqual(parseWorktreePaths(porcelainText), ["/a/main", "/a/side tree"]);
}

function assertParseWorktreePathsLeavesOutTheSubmoduleGitDirectory(): void {
    // Setup: porcelain text from a submodule: the main entry is a path inside .git/modules.
    const porcelainText = "worktree /a/.git/modules/sub\nHEAD abc\nbranch refs/heads/main\n\nworktree /b/linked\nHEAD def\nbranch refs/heads/side\n";
    // Action and verification: only the linked worktree stays.
    assert.deepEqual(parseWorktreePaths(porcelainText), ["/b/linked"]);
}

function assertJsonBlockHasExactlyTheDocumentedKeys(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter.
    const block = parseJsonBlock(executeEmitter(fixture, "fakelist"));
    // Verification: block keys and args keys.
    assert.deepEqual(Object.keys(block).sort(), ["args", "checkCommand", "collectFactsCommand", "openCount", "peerChats", "scriptPath"]);
    assert.deepEqual(Object.keys(block.args).sort(), ["checkCommand", "goal", "peerAnswers", "repoFolders", "researchTaskNumbers", "roadmapFile", "taskFolder", "workFolder", "factsFile"].sort());
}

function assertRoadmapFileSitsInThePlansFolderAndIsNamedForTheTaskList(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter.
    const block = parseJsonBlock(executeEmitter(fixture, "fakelist"));
    // Verification: the roadmap path and the check command.
    assert.equal(block.args.roadmapFile, join(fixture.repoFolder, "plans", "fakelist-roadmap.json"));
    assert.equal(block.checkCommand, `bun "${join(import.meta.dirname, "checkRoadmap.ts")}" "${block.args.roadmapFile}" "${fixture.taskFolder}"`);
}

function assertFactsCommandHoldsTheArgumentsWithFullRunFalseAndTheRepoTranscriptFolder(): void {
    // Setup: a normal fixture and one transcript folder for the repo.
    const fixture = createFixture();
    const transcriptFolderName = fixture.repoFolder.replace(/[^a-zA-Z0-9]/g, "-");
    mkdirSync(join(fixture.homeFolder, ".claude", "projects", transcriptFolderName), { recursive: true });
    // Action: run the emitter and cut the JSON out of the command.
    const block = parseJsonBlock(executeEmitter(fixture, "fakelist"));
    const command: string = block.collectFactsCommand;
    const factsArguments = JSON.parse(command.slice(command.indexOf("'") + 1, command.lastIndexOf("'")));
    // Verification: the command runs the collect script and the arguments are filled.
    assert.equal(command.startsWith(`bun "${join(import.meta.dirname, "collectTaskFacts.ts")}" '`), true);
    assert.equal(factsArguments.fullRun, false);
    assert.deepEqual(factsArguments.transcriptFolders, [join(fixture.homeFolder, ".claude", "projects", transcriptFolderName)]);
    assert.equal(factsArguments.factsFile, block.args.factsFile);
}

function assertScriptPathIsACopyOfTheWorkflowFileInsideTheRepoTopLevelFolder(): void {
    // Setup: a normal fixture whose repo folder is a temp folder.
    const fixture = createFixture();
    // Action: run the emitter.
    const block = parseJsonBlock(executeEmitter(fixture, "fakelist"));
    // Verification: the path is under the repo folder, the file exists, and its text equals the source script.
    assert.equal(block.scriptPath, join(fixture.repoFolder, ".claude_hooks", "workflows", "task-roadmap.workflow.js"));
    assert.equal(readFileSync(block.scriptPath, "utf8"), readFileSync(join(import.meta.dirname, "taskRoadmap.workflow.js"), "utf8"));
}

function assertSecondRunOverwritesAnOldCopyOfTheWorkflowFile(): void {
    // Setup: an old copy with other text.
    const fixture = createFixture();
    const copyFolder = join(fixture.repoFolder, ".claude_hooks", "workflows");
    mkdirSync(copyFolder, { recursive: true });
    writeFileSync(join(copyFolder, "task-roadmap.workflow.js"), "old text");
    // Action: run the emitter.
    const block = parseJsonBlock(executeEmitter(fixture, "fakelist"));
    // Verification: the copy holds the source text again.
    assert.equal(readFileSync(block.scriptPath, "utf8"), readFileSync(join(import.meta.dirname, "taskRoadmap.workflow.js"), "utf8"));
}

function assertWorkFolderIsNamedForTheTaskListAndFactsFileIsInsideIt(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter.
    const block = parseJsonBlock(executeEmitter(fixture, "fakelist"));
    // Verification: both paths, and the same facts file in the command.
    assert.equal(block.args.workFolder, join(tmpdir(), "task-roadmap", "fakelist"));
    assert.equal(block.args.factsFile, join(block.args.workFolder, "facts.json"));
    assert.equal(block.collectFactsCommand.includes(JSON.stringify(block.args.factsFile)), true);
}

test("parseWorktreePaths returns the path of every worktree line", assertParseWorktreePathsReturnsThePathOfEveryWorktreeLine);

test("parseWorktreePaths leaves out the git directory that a submodule reports as its main worktree", assertParseWorktreePathsLeavesOutTheSubmoduleGitDirectory);

test("the JSON block has exactly the documented keys", assertJsonBlockHasExactlyTheDocumentedKeys);

test("roadmapFile sits in the plans folder of the repo and is named for the task list", assertRoadmapFileSitsInThePlansFolderAndIsNamedForTheTaskList);

test("the facts command holds the arguments with fullRun false and the repo transcript folder", assertFactsCommandHoldsTheArgumentsWithFullRunFalseAndTheRepoTranscriptFolder);

test("scriptPath is a copy of the workflow file inside the repo top-level folder", assertScriptPathIsACopyOfTheWorkflowFileInsideTheRepoTopLevelFolder);

test("a second run overwrites an old copy of the workflow file", assertSecondRunOverwritesAnOldCopyOfTheWorkflowFile);

test("workFolder is a folder named for the task list under the task-roadmap temp folder, and factsFile is inside it", assertWorkFolderIsNamedForTheTaskListAndFactsFileIsInsideIt);
