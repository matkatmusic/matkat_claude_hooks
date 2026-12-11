// test-helpers
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function getTaskListId(): string {
    return "demo-list";
}

export function executeHook(prompt: string, home: string, taskListId: string | undefined) {
    const env: Record<string, string | undefined> = { ...process.env, HOME: home };
    delete env.CLAUDE_CODE_TASK_LIST_ID;
    if (taskListId !== undefined)
        env.CLAUDE_CODE_TASK_LIST_ID = taskListId;
    const input = JSON.stringify({ hook_event_name: "UserPromptSubmit", prompt, cwd: home });
    return spawnSync("bun", [`${import.meta.dirname}/pendingTaskList.ts`], { encoding: "utf8", env, input });
}

export function createHomeWithTasks(tasks: Record<string, unknown>[]): string {
    const home = mkdtempSync(`${tmpdir()}/pending-task-list-`);
    const taskFolder = `${home}/.claude/tasks/${getTaskListId()}`;
    mkdirSync(taskFolder, { recursive: true });
    for (const task of tasks)
        writeFileSync(`${taskFolder}/${task.id}.json`, JSON.stringify(task));
    return home;
}

export function getMixedStatusTasks(): Record<string, unknown>[] {
    return [
        { id: "10", subject: "ten pending", description: "d", status: "pending" },
        { id: "2", subject: "two pending", description: "d", status: "pending" },
        { id: "3", subject: "three working", description: "d", status: "in_progress" },
        { id: "4", subject: "four done", description: "d", status: "completed" },
    ];
}
