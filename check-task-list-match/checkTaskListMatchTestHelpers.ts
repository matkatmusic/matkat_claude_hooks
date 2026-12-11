// test-helpers
import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

function getHookFilePath(): string {
    return `${import.meta.dirname}/checkTaskListMatch.ts`;
}

export function createRepo(settingsFileName: string, taskListId: string | undefined): string {
    const repoFolder = mkdtempSync(`${tmpdir()}/taskListMatch-`);
    execFileSync("git", ["init", "-q"], { cwd: repoFolder });
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first"], { cwd: repoFolder });
    if (taskListId !== undefined) {
        mkdirSync(`${repoFolder}/.claude`);
        writeFileSync(`${repoFolder}/.claude/${settingsFileName}`, JSON.stringify({ env: { CLAUDE_CODE_TASK_LIST_ID: taskListId } }));
    }
    return repoFolder;
}

export function createWorktree(repoFolder: string): string {
    const worktreeFolder = `${repoFolder}-worktree`;
    execFileSync("git", ["worktree", "add", "-q", worktreeFolder, "-b", "feature"], { cwd: repoFolder });
    return worktreeFolder;
}

export function executeHook(toolName: string, cwd: string, sessionTaskListId: string | undefined) {
    const env: Record<string, string | undefined> = { ...process.env, CLAUDE_CODE_TASK_LIST_ID: sessionTaskListId };
    const input = JSON.stringify({ hook_event_name: "PreToolUse", tool_name: toolName, cwd });
    const hook = spawnSync("bun", [getHookFilePath()], { input, encoding: "utf8", env });
    assert.equal(hook.status, 0, hook.stderr);
    const hasOutput = hook.stdout.trim() !== "";
    if (hasOutput)
        return JSON.parse(hook.stdout).hookSpecificOutput;
    return undefined;
}
