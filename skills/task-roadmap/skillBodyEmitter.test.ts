import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseWorktreePaths } from "./skillBodyEmitter.ts";

interface EmitterBlockArguments {
    roadmapFile: string;
    workFolder: string;
    factsFile: string;
}

interface EmitterBlock {
    openCount: number;
    scriptPath: string;
    checkCommand: string;
    collectFactsCommand: string;
    args: EmitterBlockArguments;
}

function getEmitterPath(): string {
    return join(import.meta.dirname, "skillBodyEmitter.ts");
}

function executeGit(workingFolder: string, gitArguments: string[]): void {
    const result = spawnSync("git", gitArguments, { cwd: workingFolder, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
}

function createFixture(): { homeFolder: string; repoFolder: string; taskFolder: string } {
    const rootFolder = mkdtempSync(join(tmpdir(), "roadmap-emitter-"));
    const homeFolder = join(rootFolder, "home");
    const taskFolder = join(homeFolder, ".claude", "tasks", "fakelist");
    mkdirSync(taskFolder, { recursive: true });
    mkdirSync(join(homeFolder, ".claude", "sessions"));
    mkdirSync(join(homeFolder, ".claude", "projects"));
    for (const [taskNumber, status] of [["10", "pending"], ["2", "in_progress"], ["3", "completed"]])
        writeFileSync(join(taskFolder, `${taskNumber}.json`), JSON.stringify({ id: taskNumber, subject: `task ${taskNumber}`, status }));
    const repoFolder = join(rootFolder, "my.repo");
    mkdirSync(repoFolder);
    executeGit(repoFolder, ["init", "-q"]);
    executeGit(repoFolder, ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first"]);
    return { homeFolder, repoFolder: realpathSync(repoFolder), taskFolder };
}

function executeEmitter(fixture: { homeFolder: string; repoFolder: string }, taskListId: string | undefined): string {
    const environment: Record<string, string> = { PATH: process.env.PATH as string, HOME: fixture.homeFolder, TMPDIR: tmpdir() };
    if (taskListId !== undefined)
        environment.CLAUDE_CODE_TASK_LIST_ID = taskListId;
    const result = spawnSync("bun", [getEmitterPath()], { cwd: fixture.repoFolder, env: environment, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

function parseJsonBlock(output: string): EmitterBlock {
    const startMarker = "```json\n";
    const startIndex = output.indexOf(startMarker);
    assert.notEqual(startIndex, -1);
    const endIndex = output.indexOf("\n```", startIndex + startMarker.length);
    return JSON.parse(output.slice(startIndex + startMarker.length, endIndex));
}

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

function assertOpenCountCountsTheTasksThatAreNotCompleted(): void {
    // Setup: tasks 10 pending, 2 in_progress, 3 completed.
    const fixture = createFixture();
    // Action: run the emitter.
    const block = parseJsonBlock(executeEmitter(fixture, "fakelist"));
    // Verification: two open tasks.
    assert.equal(block.openCount, 2);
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

function assertNoJsonIsPrintedWithoutATaskListId(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action and verification: an unset id prints no block.
    assert.equal(executeEmitter(fixture, undefined).includes("```json"), false);
}

test("parseWorktreePaths returns the path of every worktree line", assertParseWorktreePathsReturnsThePathOfEveryWorktreeLine);

test("parseWorktreePaths leaves out the git directory that a submodule reports as its main worktree", assertParseWorktreePathsLeavesOutTheSubmoduleGitDirectory);

test("the JSON block has exactly the documented keys", assertJsonBlockHasExactlyTheDocumentedKeys);

test("openCount counts the tasks that are not completed", assertOpenCountCountsTheTasksThatAreNotCompleted);

test("roadmapFile sits in the plans folder of the repo and is named for the task list", assertRoadmapFileSitsInThePlansFolderAndIsNamedForTheTaskList);

test("the facts command holds the arguments with fullRun false and the repo transcript folder", assertFactsCommandHoldsTheArgumentsWithFullRunFalseAndTheRepoTranscriptFolder);

test("scriptPath is a copy of the workflow file inside the repo top-level folder", assertScriptPathIsACopyOfTheWorkflowFileInsideTheRepoTopLevelFolder);

test("a second run overwrites an old copy of the workflow file", assertSecondRunOverwritesAnOldCopyOfTheWorkflowFile);

test("workFolder is a folder named for the task list under the task-roadmap temp folder, and factsFile is inside it", assertWorkFolderIsNamedForTheTaskListAndFactsFileIsInsideIt);

test("no JSON is printed without a task list id", assertNoJsonIsPrintedWithoutATaskListId);
