#!/usr/bin/env bun
// Usage: bun listTasksClosedByPruning.ts <taskFolder>
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

interface PrunedTask {
    taskNumber: number;
    line: string;
}

function comparePrunedTasks(first: PrunedTask, second: PrunedTask): number {
    return first.taskNumber - second.taskNumber;
}

function findPrunedTask(taskFolder: string, fileName: string): PrunedTask | undefined {
    const task = JSON.parse(readFileSync(join(taskFolder, fileName), "utf8"));
    const closedBy = task.metadata?.closedBy;
    if (closedBy === undefined)
        return undefined;
    const closedByMentionsPruning = String(closedBy).includes("pruning");
    if (!closedByMentionsPruning)
        return undefined;
    const taskNumber = Number(fileName.slice(0, -".json".length));
    return { taskNumber, line: `#${taskNumber} ${task.status} | ${closedBy} | ${task.metadata.closedReason}` };
}

function listPrunedTasks(taskFolder: string): PrunedTask[] {
    const prunedTasks: PrunedTask[] = [];
    for (const fileName of readdirSync(taskFolder)) {
        const isJsonFile = fileName.endsWith(".json");
        if (!isJsonFile)
            continue;
        const prunedTask = findPrunedTask(taskFolder, fileName);
        if (prunedTask !== undefined)
            prunedTasks.push(prunedTask);
    }
    return prunedTasks;
}

export function buildPruningTaskReport(taskFolder: string): string {
    const prunedTasks = listPrunedTasks(taskFolder);
    if (prunedTasks.length === 0)
        return "No tasks closed by pruning.";
    prunedTasks.sort(comparePrunedTasks);
    const taskLines: string[] = [];
    for (const prunedTask of prunedTasks)
        taskLines.push(prunedTask.line);
    return taskLines.join("\n");
}

function main(): void {
    console.log(buildPruningTaskReport(process.argv[2]));
}

if (import.meta.main) {
    main();
}
