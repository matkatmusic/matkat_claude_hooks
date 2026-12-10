#!/usr/bin/env bun
// Usage: bun listTasksClosedByRun.ts <taskFolder> <closedBy>
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

interface ClosedTask {
    taskNumber: number;
    status: string;
}

function compareTaskNumbers(first: ClosedTask, second: ClosedTask): number {
    return first.taskNumber - second.taskNumber;
}

function listClosedTasks(taskFolder: string, closedBy: string): ClosedTask[] {
    const closedTasks: ClosedTask[] = [];
    for (const fileName of readdirSync(taskFolder)) {
        const isJsonFile = fileName.endsWith(".json");
        if (!isJsonFile)
            continue;
        const task = JSON.parse(readFileSync(join(taskFolder, fileName), "utf8"));
        if (task.metadata?.closedBy === closedBy)
            closedTasks.push({ taskNumber: Number(fileName.slice(0, -".json".length)), status: task.status });
    }
    return closedTasks;
}

export function buildClosedTaskReport(taskFolder: string, closedBy: string): string {
    const closedTasks = listClosedTasks(taskFolder, closedBy);
    if (closedTasks.length === 0)
        return `No tasks closed by ${closedBy}.`;
    closedTasks.sort(compareTaskNumbers);
    const taskLines: string[] = [];
    for (const closedTask of closedTasks)
        taskLines.push(`#${closedTask.taskNumber} ${closedTask.status}`);
    return taskLines.join("\n");
}

function main(): void {
    console.log(buildClosedTaskReport(process.argv[2], process.argv[3]));
}

if (import.meta.main) {
    main();
}
