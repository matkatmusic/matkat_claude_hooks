#!/usr/bin/env bun
import { existsSync, readFileSync } from "node:fs";
import { findTaskFolder, readPromptFromStdin, TASK_LIST_ID_NOT_SET_REASON, writeBlockDecision } from "../shared/sessionTasks.ts";

// UserPromptSubmit hook: /task-details #N blocks the prompt and shows that session task to the user.
function getShownFields(): string[] {
    return ["id", "subject", "description", "status"];
}

function formatFieldLine(key: string, value: unknown): string {
    const isArray = Array.isArray(value);
    if (isArray) {
        const joined = value.length === 0 ? "(none)" : value.join(", ");
        return `${key}: ${joined}`;
    }
    const isObject = typeof value === "object";
    const isNotNull = value !== null;
    const isNonNullObject = isObject && isNotNull;
    if (isNonNullObject)
        return `${key}: ${JSON.stringify(value)}`;
    return `${key}: ${value}`;
}

function formatTask(taskNumber: string, task: Record<string, unknown>): string {
    const lines = [`Task #${taskNumber} (${task.status}): ${task.subject}`, "", String(task.description)];
    const otherLines: string[] = [];
    const shownFields = getShownFields();
    for (const [key, value] of Object.entries(task)) {
        const isShownField = shownFields.includes(key);
        if (isShownField)
            continue;
        otherLines.push(formatFieldLine(key, value));
    }
    if (otherLines.length > 0)
        lines.push("", ...otherLines);
    return lines.join("\n");
}

function buildReason(taskNumber: string | undefined): string {
    if (taskNumber === undefined)
        return "Usage: /task-details #<number>";
    const taskFolder = findTaskFolder();
    if (taskFolder === undefined)
        return TASK_LIST_ID_NOT_SET_REASON;
    const taskPath = `${taskFolder}/${taskNumber}.json`;
    const taskFileExists = existsSync(taskPath);
    if (!taskFileExists)
        return `Task #${taskNumber}: not found in ${taskFolder}`;
    return formatTask(taskNumber, JSON.parse(readFileSync(taskPath, "utf8")));
}

function main(): void {
    const prompt = readPromptFromStdin();
    const isCommandAlone = prompt === "/task-details";
    const startsWithCommand = prompt.startsWith("/task-details ");
    const isTaskDetailsCommand = isCommandAlone || startsWithCommand;
    if (!isTaskDetailsCommand)
        process.exit(0);
    const argumentText = prompt.slice("/task-details".length).trim();
    const taskNumber = argumentText.match(/^#?(\d+)/)?.[1];
    const reason = buildReason(taskNumber);
    writeBlockDecision(reason);
}

if (import.meta.main) {
    main();
}
