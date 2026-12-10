#!/usr/bin/env bun
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { getSetting } from "../shared/settings.ts";
import { findNeedsBuildingLines } from "./needsBuildingLines.ts";
import { isListed } from "./listedMatch.ts";
// Stop hook: blocks when the reply names work still to build that isn't on the task list.

interface TranscriptTextBlock { type: string; text: string }
interface TranscriptEntry { message?: { content?: TranscriptTextBlock[] | string } }

function joinTextBlocks(entry: TranscriptEntry): string {
    const blocks = Array.isArray(entry.message?.content) ? entry.message.content : [];
    let text = "";
    for (const block of blocks) {
        if (block.type === "text")
            text += block.text;
    }
    return text;
}

export function getLastAssistantText(transcript: string): string {
    const lines = transcript.split("\n");
    for (let i = lines.length - 1; i >= 0; i--) {
        if (!lines[i])
            continue;
        const entry = JSON.parse(lines[i]);
        if (entry.type !== "assistant")
            continue;
        return joinTextBlocks(entry);
    }
    return "";
}

export function getOpenTaskSubjects(dir: string): string[] {
    const isDirPresent = existsSync(dir);
    if (!isDirPresent)
        return [];
    const subjects: string[] = [];
    for (const name of readdirSync(dir)) {
        const isJsonFile = name.endsWith(".json");
        if (!isJsonFile)
            continue;
        const task = JSON.parse(readFileSync(`${dir}/${name}`, "utf8"));
        if (task.status !== "completed")
            subjects.push(task.subject);
    }
    return subjects;
}

function getUnlistedLines(input: { settings?: Record<string, string>; session_id?: string }, lines: string[]): string[] {
    const taskListId = process.env.CLAUDE_CODE_TASK_LIST_ID ?? input.session_id;
    const subjects = getOpenTaskSubjects(`${getSetting(input, "CLAUDE_HOOKS_TASKS_DIR")}/${taskListId}`);
    const minimumWordLength = Number(getSetting(input, "CLAUDE_HOOKS_UNLISTED_MIN_WORD_LENGTH"));
    const minimumSharedWords = Number(getSetting(input, "CLAUDE_HOOKS_UNLISTED_MIN_SHARED_WORDS"));
    const unlisted: string[] = [];
    for (const line of lines) {
        const isLineListed = isListed(line, subjects, minimumWordLength, minimumSharedWords);
        if (!isLineListed)
            unlisted.push(line);
    }
    return unlisted;
}

function buildBlockReason(unlisted: string[]): string {
    let bulletedList = "";
    for (const line of unlisted)
        bulletedList += `\n- ${line}`;
    return `These items are not on the task list. Add each with TaskCreate, then end the turn:${bulletedList}`;
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    if (input.stop_hook_active)
        process.exit(0);
    const message = input.last_assistant_message ?? "";
    const lines = findNeedsBuildingLines(message);
    if (lines.length === 0)
        process.exit(0);
    const unlisted = getUnlistedLines(input, lines);
    if (unlisted.length === 0)
        process.exit(0);
    const reason = buildBlockReason(unlisted);
    console.log(JSON.stringify({ decision: "block", reason }));
}

if (import.meta.main) {
    main();
}
