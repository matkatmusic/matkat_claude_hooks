// test-helpers
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function getClosedBy(): string {
    return "task-list pruning 2026-01-02";
}

export function writeTask(taskFolder: string, taskId: string, status: string, metadata: Record<string, unknown> | undefined): void {
    const task: Record<string, unknown> = { id: taskId, subject: `task ${taskId}`, status };
    if (metadata !== undefined)
        task.metadata = metadata;
    writeFileSync(join(taskFolder, `${taskId}.json`), JSON.stringify(task));
}

export function createTaskFolder(): string {
    return mkdtempSync(join(tmpdir(), "closed-tasks-"));
}
