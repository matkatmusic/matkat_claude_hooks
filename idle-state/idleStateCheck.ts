#!/usr/bin/env bun
// Stop hook: on the first turn, blocks until the model read and named each idle-state file.
import { readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { isPromptLine } from "../shared/promptLine.ts";
import { getSessionStatePath, readSessionState } from "../shared/sessionState.ts";
import { readSettings, isEnabled, getSetting, getDispatcherDirectory } from "../shared/settings.ts";

export function isFirstTurn(transcript: string): boolean {
    let promptCount = 0;
    for (const line of transcript.split("\n")) {
        if (line === "")
            continue;
        const entry = JSON.parse(line);
        const isPrompt = isPromptLine(entry);
        if (isPrompt)
            promptCount++;
    }
    return promptCount <= 1;
}

interface TranscriptEntry {
    type: string;
    message?: { role?: string; content?: unknown };
}

interface AssistantBlock {
    type: string;
    name: string;
    text: string;
    input: { file_path: string };
}

function isAssistantEntry(entry: TranscriptEntry): boolean {
    const isAssistantType = entry.type === "assistant";
    const isAssistantBlob = entry.type === "api-request-blob" && entry.message?.role === "assistant";
    return isAssistantType || isAssistantBlob;
}

function collectAssistantBlocks(transcript: string): AssistantBlock[] {
    const assistantBlocks: AssistantBlock[] = [];
    for (const line of transcript.split("\n")) {
        if (line === "")
            continue;
        const entry: TranscriptEntry = JSON.parse(line);
        const entryIsAssistant = isAssistantEntry(entry);
        if (!entryIsAssistant)
            continue;
        const content = entry.message?.content;
        const entryBlocks = Array.isArray(content) ? content : [];
        assistantBlocks.push(...entryBlocks);
    }
    return assistantBlocks;
}

export function findUnreadFiles(files: string[], transcript: string): string[] {
    const readPaths: string[] = [];
    for (const block of collectAssistantBlocks(transcript)) {
        const isRead = block.type === "tool_use" && block.name === "Read";
        if (isRead)
            readPaths.push(resolve(block.input.file_path));
    }
    const unread: string[] = [];
    for (const file of files) {
        const wasRead = readPaths.includes(resolve(file));
        if (!wasRead)
            unread.push(file);
    }
    return unread;
}

export function collectReplyText(transcript: string): string {
    let replyText = "";
    for (const block of collectAssistantBlocks(transcript)) {
        const isText = block.type === "text";
        if (isText)
            replyText += block.text + "\n";
    }
    return replyText;
}

export function findUnnamedFiles(files: string[], replyText: string): string[] {
    const unnamed: string[] = [];
    for (const file of files) {
        const wasNamed = replyText.includes(basename(file, ".json"));
        if (!wasNamed)
            unnamed.push(file);
    }
    return unnamed;
}

export function isReaderEnabled(dispatcherDir = getDispatcherDirectory()): boolean {
    return isEnabled(readSettings(dispatcherDir), "idleStateReader", "UserPromptSubmit");
}

function buildBlockReason(unread: string[], unnamed: string[]): string {
    let reason = "Before you end your first turn, read each idle-state file and tell the user about the recent work in it.";
    if (unread.length > 0)
        reason += `\nNot read yet:\n${unread.join("\n")}`;
    if (unnamed.length > 0) {
        const names: string[] = [];
        for (const file of unnamed)
            names.push(basename(file, ".json"));
        reason += `\nNot named in your reply yet:\n${names.join("\n")}`;
    }
    reason += "\nName each file in your reply.";
    return reason;
}

function reportUnfinishedFiles(lastAssistantMessage: string, files: string[], transcript: string): void {
    const unread = findUnreadFiles(files, transcript);
    const unnamed = findUnnamedFiles(files, collectReplyText(transcript) + lastAssistantMessage);
    const allRead = unread.length === 0;
    const allNamed = unnamed.length === 0;
    const allDone = allRead && allNamed;
    if (allDone)
        process.exit(0);
    const reason = buildBlockReason(unread, unnamed);
    console.log(JSON.stringify({ decision: "block", reason }));
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const readerEnabled = isReaderEnabled();
    if (!readerEnabled)
        process.exit(0);
    const state = readSessionState(getSessionStatePath(input.transcript_path, getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR")));
    const files = state.idleStateFiles ?? [];
    if (files.length === 0)
        process.exit(0);
    const transcript = readFileSync(input.transcript_path, "utf8");
    const firstTurn = isFirstTurn(transcript);
    if (!firstTurn)
        process.exit(0);
    reportUnfinishedFiles(input.last_assistant_message ?? "", files, transcript);
}

if (import.meta.main) {
    main();
}
