#!/usr/bin/env bun
// Adds the journal entries of a handoff file to the project journal.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collectPrompts, findPromptIndex, parseLogLines } from "./chatLogPrompts.ts";
import type { ChatPrompt, HandoffJournalEntry, HandoffState, JournalAddition, JournalItem, LogLine } from "./journalTypes.ts";
import { findMainProjectFolder } from "./mainProjectFolder.ts";

function formatTwoDigits(value: number): string {
    return String(value).padStart(2, "0");
}

function formatLocalDate(moment: Date): string {
    return `${moment.getFullYear()}-${formatTwoDigits(moment.getMonth() + 1)}-${formatTwoDigits(moment.getDate())}`;
}

function formatLocalTime(moment: Date): string {
    return `${formatTwoDigits(moment.getHours())}:${formatTwoDigits(moment.getMinutes())}`;
}

// The last title line wins.
function findCustomTitle(logLines: LogLine[]): string | undefined {
    let customTitle: string | undefined = undefined;
    for (const logLine of logLines) {
        if (logLine.type === "custom-title")
            customTitle = logLine.customTitle;
    }
    return customTitle;
}

// An unnamed chat uses the first 6 words of its first non-command prompt, else its id.
function findSessionName(logLines: LogLine[], prompts: ChatPrompt[], sessionId: string): string {
    const customTitle = findCustomTitle(logLines);
    if (customTitle !== undefined)
        return customTitle;
    for (const prompt of prompts) {
        const isCommand = prompt.text.startsWith("<command-name>");
        if (isCommand)
            continue;
        const words = prompt.text.split(" ");
        return words.slice(0, 6).join(" ");
    }
    return `chat ${sessionId.slice(0, 8)}`;
}

function findStartTime(logLines: LogLine[], date: string): string {
    for (const logLine of logLines) {
        if (logLine.timestamp === undefined)
            continue;
        const moment = new Date(logLine.timestamp);
        const lineDate = formatLocalDate(moment);
        if (lineDate === date)
            return formatLocalTime(moment);
    }
    throw new Error(`the chat log has no line on ${date}`);
}

function findAddition(additions: JournalAddition[], date: string): JournalAddition | undefined {
    for (const addition of additions) {
        if (addition.date === date)
            return addition;
    }
    return undefined;
}

function getAddition(additions: JournalAddition[], date: string, sessionId: string, logLines: LogLine[], prompts: ChatPrompt[]): JournalAddition {
    const found = findAddition(additions, date);
    if (found !== undefined)
        return found;
    const sessionName = findSessionName(logLines, prompts, sessionId);
    const startTime = findStartTime(logLines, date);
    const addition: JournalAddition = { date, session: { sessionId, sessionName, startTime, items: [] } };
    additions.push(addition);
    return addition;
}

function createJournalItem(entry: HandoffJournalEntry, sentAt: Date): JournalItem {
    const { promptStart: _promptStart, ...entryFields } = entry;
    return { time: formatLocalTime(sentAt), ...entryFields };
}

export function buildJournalAdditions(state: HandoffState, logText: string): JournalAddition[] {
    if (state.journal === undefined)
        throw new Error(`the handoff file has no journal key: session ${state.sessionId}`);
    const logLines = parseLogLines(logText);
    const prompts = collectPrompts(logLines);
    const additions: JournalAddition[] = [];
    let promptIndex = 0;
    for (const entry of state.journal) {
        // ponytail: each handoff searches from the top, so an old prompt with the same start gives the old time; upgrade: search only after the last handoff.
        promptIndex = findPromptIndex(prompts, entry.promptStart, promptIndex);
        const sentAt = prompts[promptIndex]!.sentAt;
        const addition = getAddition(additions, formatLocalDate(sentAt), state.sessionId, logLines, prompts);
        addition.session.items.push(createJournalItem(entry, sentAt));
    }
    return additions;
}

function executeJournalUpdate(projectFolder: string, addition: JournalAddition): void {
    const inputFolder = mkdtempSync(join(tmpdir(), "journal-input-"));
    const inputPath = join(inputFolder, "input.json");
    writeFileSync(inputPath, JSON.stringify(addition));
    const updateScript = join(import.meta.dirname, "updateJournal.ts");
    const result = spawnSync(process.execPath, [updateScript, projectFolder, inputPath], { encoding: "utf8" });
    if (result.status !== 0)
        throw new Error(`updateJournal failed for ${addition.date}: ${result.stderr}`);
    rmSync(inputFolder, { recursive: true });
}

export function addJournalFromState(handoffPath: string, chatLogPath: string, projectRoot: string): void {
    const state = JSON.parse(readFileSync(handoffPath, "utf8"));
    const additions = buildJournalAdditions(state, readFileSync(chatLogPath, "utf8"));
    for (const addition of additions)
        executeJournalUpdate(findMainProjectFolder(projectRoot), addition);
}

function main(): void {
    addJournalFromState(process.argv[2]!, process.argv[3]!, process.argv[4]!);
}

if (import.meta.main)
    main();
