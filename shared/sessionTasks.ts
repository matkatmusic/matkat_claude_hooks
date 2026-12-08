import { existsSync, readdirSync, readFileSync } from "node:fs";

export function getTaskListIdNotSetReason(): string {
    return "CLAUDE_CODE_TASK_LIST_ID is not set, so the task list is unknown.";
}

// Plugin skills reach the hook namespaced, as /matkat-hooks:task-details.
export function readPromptFromStdin(): string {
    const payload = JSON.parse(readFileSync(0, "utf8"));
    return (typeof payload.prompt === "string" ? payload.prompt.trimStart() : "").replace(/^\/[\w-]+:/, "/");
}

export function writeBlockDecision(reason: string): void {
    process.stdout.write(JSON.stringify({ decision: "block", reason }) + "\n");
}

export function findTaskFolder(): string | undefined {
    const taskListId = process.env.CLAUDE_CODE_TASK_LIST_ID;
    if (!taskListId)
        return undefined;
    return `${process.env.HOME}/.claude/tasks/${taskListId}`;
}

function compareTaskNumbers(first: { taskNumber: number }, second: { taskNumber: number }): number {
    return first.taskNumber - second.taskNumber;
}

function collectMatchingTasks(taskFolder: string, status: string): { taskNumber: number; subject: string }[] {
    const matchingTasks: { taskNumber: number; subject: string }[] = [];
    // a task list with no tasks yet has no folder
    const fileNames = existsSync(taskFolder) ? readdirSync(taskFolder) : [];
    for (const fileName of fileNames) {
        const isTaskFile = fileName.endsWith(".json");
        if (!isTaskFile)
            continue;
        const task = JSON.parse(readFileSync(`${taskFolder}/${fileName}`, "utf8"));
        if (task.status !== status)
            continue;
        matchingTasks.push({ taskNumber: Number(fileName.slice(0, -".json".length)), subject: task.subject });
    }
    return matchingTasks;
}

export function buildSubjectListForStatus(taskFolder: string, status: string): string {
    const matchingTasks = collectMatchingTasks(taskFolder, status);
    if (matchingTasks.length === 0)
        return `No ${status.replace("_", " ")} tasks.`;
    matchingTasks.sort(compareTaskNumbers);
    const subjectLines: string[] = [];
    for (const matchingTask of matchingTasks)
        subjectLines.push(`#${matchingTask.taskNumber} ${matchingTask.subject}`);
    return subjectLines.join("\n");
}
