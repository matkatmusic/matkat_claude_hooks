// test-helpers
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { getDispatcherDirectory, getValues, readSettings } from "../shared/settings.ts";

export function getTaskListId(): string {
    return "committed-task-check-test";
}

export function getOpenTaskNumber(): number {
    return 7;
}

function getTeamValues(): Record<string, string> {
    return getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
}

export function getTeamLeaderJob(): string {
    return getTeamValues()["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"];
}

export function getDirectorJob(): string {
    return getTeamValues()["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"];
}

export function getHelperJob(): string {
    return getTeamValues()["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"].split(",")[0];
}

interface Fixture {
    repo: string;
    home: string;
    stateDir: string;
    transcriptPath: string;
    sessionId: string;
}

export function executeGit(folder: string, args: string[]): string {
    const identity = ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "-c", "protocol.file.allow=always"];
    return execFileSync("git", ["-C", folder, ...identity, ...args], { encoding: "utf8" }).trim();
}

export function createCommit(folder: string, fileName: string, message: string = `title of ${fileName}`): string {
    writeFileSync(`${folder}/${fileName}`, fileName);
    executeGit(folder, ["add", fileName]);
    executeGit(folder, ["commit", "-q", "-m", message]);
    return executeGit(folder, ["rev-parse", "--short", "HEAD"]);
}

function writeTask(home: string, taskNumber: number, status: string): void {
    const taskFolder = `${home}/.claude/tasks/${getTaskListId()}`;
    mkdirSync(taskFolder, { recursive: true });
    const task = { id: String(taskNumber), subject: `subject ${taskNumber}`, description: "", status, blocks: [], blockedBy: [] };
    writeFileSync(`${taskFolder}/${taskNumber}.json`, JSON.stringify(task));
}

export function setUpFixture(taskStatus: string): Fixture {
    const root = mkdtempSync(`${tmpdir()}/committed-task-check-`);
    const repo = `${root}/repo`;
    const home = `${root}/home`;
    const stateDir = `${root}/state`;
    mkdirSync(repo);
    executeGit(repo, ["init", "-q", "-b", "main"]);
    createCommit(repo, "first.txt");
    writeTask(home, getOpenTaskNumber(), taskStatus);
    const transcriptPath = `${root}/session-one.jsonl`;
    return { repo, home, stateDir, transcriptPath, sessionId: "session-one" };
}

export function writeTranscript(fixture: Fixture): void {
    writeFileSync(fixture.transcriptPath, "");
}

interface ToolCall { name: string; input: object; result: string; isError?: boolean; useLineType?: string }

export function appendToolCall(transcriptPath: string, call: ToolCall): void {
    const id = `toolu_${randomUUID()}`;
    const useLine = { type: call.useLineType ?? "assistant", message: { role: "assistant", content: [{ type: "tool_use", id, name: call.name, input: call.input }] } };
    const resultLine = { type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: call.result, is_error: call.isError ?? false }] } };
    appendFileSync(transcriptPath, `${JSON.stringify(useLine)}\n${JSON.stringify(resultLine)}\n`);
}

export function appendCommitToChat(transcriptPath: string, commitHash: string): void {
    appendToolCall(transcriptPath, { name: "Bash", input: { command: "git commit -m work" }, result: `[main ${commitHash}] work` });
}

export function appendEditToChat(transcriptPath: string, filePath: string): void {
    appendToolCall(transcriptPath, { name: "Edit", input: { file_path: filePath }, result: "The file has been updated." });
}

export function createCommitInChat(fixture: Fixture, folder: string, fileName: string, message?: string): string {
    const commitHash = createCommit(folder, fileName, message);
    appendCommitToChat(fixture.transcriptPath, commitHash);
    return commitHash;
}

export function findTopLevelFolder(folder: string): string {
    return executeGit(folder, ["rev-parse", "--show-toplevel"]);
}

export function readReason(output: string): string {
    const decision = JSON.parse(output);
    assert.equal(decision.decision, "block");
    return decision.reason;
}

export function waitPastNextSecond(): void {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100);
}

function buildHookPayload(fixture: Fixture, overrides: object): object {
    return {
        cwd: fixture.repo,
        session_id: fixture.sessionId,
        transcript_path: fixture.transcriptPath,
        stop_hook_active: false,
        settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: fixture.stateDir },
        ...overrides,
    };
}

export function executeHook(fixture: Fixture, overrides: object = {}, taskListId: string | null = getTaskListId(), teamJob: string | undefined = undefined): string {
    const payload = buildHookPayload(fixture, overrides);
    const environment: Record<string, string | undefined> = { ...process.env, HOME: fixture.home, CLAUDE_CODE_TASK_LIST_ID: taskListId ?? undefined, CLAUDE_TMUX_TEAM_JOB: teamJob };
    const result = spawnSync("bun", [`${import.meta.dirname}/committedTaskCheck.ts`], {
        input: JSON.stringify(payload),
        encoding: "utf8",
        env: environment,
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
}

export function readListFileNamedInMessage(output: string): string {
    const pathMatch = readReason(output).match(/\S+-committed-task-check\.txt/);
    assert.ok(pathMatch !== null);
    return readFileSync(pathMatch[0], "utf8");
}

export function assertBlocksWithCommit(output: string, commitHash: string): void {
    assert.ok(readListFileNamedInMessage(output).includes(commitHash));
}
