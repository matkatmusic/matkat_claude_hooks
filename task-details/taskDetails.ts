#!/usr/bin/env bun
import { existsSync, readFileSync } from "node:fs";
import { findTaskFolder, readPromptFromStdin, TASK_LIST_ID_NOT_SET_REASON, writeBlockDecision } from "../shared/sessionTasks.ts";

// UserPromptSubmit hook: /task-details #N blocks the prompt and shows that session task to the user.
const SHOWN_FIELDS = ["id", "subject", "description", "status"];

function formatTask(taskNumber: string, task: Record<string, unknown>): string {
    const lines = [`Task #${taskNumber} (${task.status}): ${task.subject}`, "", String(task.description)];
    const otherLines: string[] = [];
    for (const [key, value] of Object.entries(task)) {
        if (SHOWN_FIELDS.includes(key))
            continue;
        if (Array.isArray(value)) {
            const joined = value.length === 0 ? "(none)" : value.join(", ");
            otherLines.push(`${key}: ${joined}`);
        }
        else if (typeof value === "object" && value !== null) {
            otherLines.push(`${key}: ${JSON.stringify(value)}`);
        }
        else {
            otherLines.push(`${key}: ${value}`);
        }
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
    if (!existsSync(taskPath))
        return `Task #${taskNumber}: not found in ${taskFolder}`;
    return formatTask(taskNumber, JSON.parse(readFileSync(taskPath, "utf8")));
}


const prompt = readPromptFromStdin();
if (prompt !== "/task-details" && !prompt.startsWith("/task-details "))
    process.exit(0);

const argumentText = prompt.slice("/task-details".length).trim();
const taskNumber = argumentText.match(/^#?(\d+)/)?.[1];
const reason = buildReason(taskNumber);
writeBlockDecision(reason);
