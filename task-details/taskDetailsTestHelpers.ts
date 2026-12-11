// test-helpers
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

function getScriptPath() {
    return `${import.meta.dirname}/taskDetails.ts`;
}

export function getTaskListId() {
    return "demo-list";
}

export function createHomeWithTask(taskNumber: string, task: Record<string, unknown>): string {
    const home = mkdtempSync(`${tmpdir()}/task-details-`);
    const taskFolder = `${home}/.claude/tasks/${getTaskListId()}`;
    mkdirSync(taskFolder, { recursive: true });
    writeFileSync(`${taskFolder}/${taskNumber}.json`, JSON.stringify(task));
    return home;
}

export function executeHook(prompt: string, home: string, taskListId: string | undefined) {
    const env: Record<string, string | undefined> = { ...process.env, HOME: home };
    delete env.CLAUDE_CODE_TASK_LIST_ID;
    if (taskListId !== undefined)
        env.CLAUDE_CODE_TASK_LIST_ID = taskListId;
    const input = JSON.stringify({ hook_event_name: "UserPromptSubmit", prompt, cwd: home });
    return spawnSync("bun", [getScriptPath()], { encoding: "utf8", env, input });
}

export function getCompletedTask() {
    return {
        id: "384",
        subject: "turn off only Stop hooks",
        description: "Write a marker file.\nSkip Stop hooks while it exists.",
        status: "completed",
        blocks: [],
        blockedBy: ["12", "13"],
        metadata: { source: "user" },
    };
}

export function containsLineStartingWith(lines: string[], prefix: string): boolean {
    for (const line of lines) {
        const hasPrefix = line.startsWith(prefix);
        if (hasPrefix)
            return true;
    }
    return false;
}
