// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function spawnModuleSnippet(snippet: string, input: string) {
    const modulePath = `${import.meta.dirname}/sessionTasks.ts`;
    const code = `import * as sessionTasks from ${JSON.stringify(modulePath)};\n${snippet}`;
    return spawnSync("bun", ["-e", code], { encoding: "utf8", input });
}

export function createTaskFolder(tasks: Record<string, unknown>[]): string {
    const taskFolder = mkdtempSync(`${tmpdir()}/session-tasks-`);
    for (const task of tasks)
        writeFileSync(`${taskFolder}/${task.id}.json`, JSON.stringify(task));
    return taskFolder;
}
