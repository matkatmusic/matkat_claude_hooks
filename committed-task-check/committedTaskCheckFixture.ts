import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { DISPATCHER_DIR, getValues, readSettings } from "../shared/settings.ts";

export const TASK_LIST_ID = "committed-task-check-test";
export const OPEN_TASK_NUMBER = 7;
const teamValues = getValues(readSettings(DISPATCHER_DIR), "claude-tmux-team");
export const TEAM_LEADER_JOB = teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"];
export const DIRECTOR_JOB = teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"];
export const HELPER_JOB = teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"].split(",")[0];

interface Fixture {
    repo: string;
    home: string;
    stateDir: string;
    transcriptPath: string;
    sessionId: string;
}

export function runGit(folder: string, args: string[]): string {
    const identity = ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "-c", "protocol.file.allow=always"];
    return execFileSync("git", ["-C", folder, ...identity, ...args], { encoding: "utf8" }).trim();
}

export function makeCommit(folder: string, fileName: string, message: string = `title of ${fileName}`): string {
    writeFileSync(`${folder}/${fileName}`, fileName);
    runGit(folder, ["add", fileName]);
    runGit(folder, ["commit", "-q", "-m", message]);
    return runGit(folder, ["rev-parse", "--short", "HEAD"]);
}

function writeTask(home: string, taskNumber: number, status: string): void {
    const taskFolder = `${home}/.claude/tasks/${TASK_LIST_ID}`;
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
    runGit(repo, ["init", "-q", "-b", "main"]);
    makeCommit(repo, "first.txt");
    writeTask(home, OPEN_TASK_NUMBER, taskStatus);
    const transcriptPath = `${root}/session-one.jsonl`;
    return { repo, home, stateDir, transcriptPath, sessionId: "session-one" };
}

export function writeTranscript(fixture: Fixture): void {
    writeFileSync(fixture.transcriptPath, "");
}

interface ToolCall { name: string; input: object; result: string; isError?: boolean; useLineType?: string }

export function recordToolCall(transcriptPath: string, call: ToolCall): void {
    const id = `toolu_${randomUUID()}`;
    const useLine = { type: call.useLineType ?? "assistant", message: { role: "assistant", content: [{ type: "tool_use", id, name: call.name, input: call.input }] } };
    const resultLine = { type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: call.result, is_error: call.isError ?? false }] } };
    appendFileSync(transcriptPath, `${JSON.stringify(useLine)}\n${JSON.stringify(resultLine)}\n`);
}

export function recordCommitInChat(transcriptPath: string, commitHash: string): void {
    recordToolCall(transcriptPath, { name: "Bash", input: { command: "git commit -m work" }, result: `[main ${commitHash}] work` });
}

export function recordEditInChat(transcriptPath: string, filePath: string): void {
    recordToolCall(transcriptPath, { name: "Edit", input: { file_path: filePath }, result: "The file has been updated." });
}

export function makeCommitInChat(fixture: Fixture, folder: string, fileName: string, message?: string): string {
    const commitHash = makeCommit(folder, fileName, message);
    recordCommitInChat(fixture.transcriptPath, commitHash);
    return commitHash;
}

export function findTopLevelFolder(folder: string): string {
    return runGit(folder, ["rev-parse", "--show-toplevel"]);
}

export function readReason(output: string): string {
    const decision = JSON.parse(output);
    assert.equal(decision.decision, "block");
    return decision.reason;
}

export function sleepPastNextSecond(): void {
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

export function runHook(fixture: Fixture, overrides: object = {}, taskListId: string | null = TASK_LIST_ID, teamJob: string | undefined = undefined): string {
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

export function assertBlocksWithCommit(output: string, commitHash: string): void {
    assert.ok(readReason(output).includes(commitHash));
}
