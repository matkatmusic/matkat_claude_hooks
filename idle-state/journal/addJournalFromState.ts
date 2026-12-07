#!/usr/bin/env bun
// Adds the journal entries of a handoff file to the project journal.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface HandoffJournalEntry {
    promptStart: string;
    sentence: string;
    kind: string;
    proof: string;
}

export interface HandoffState {
    sessionId: string;
    journal?: HandoffJournalEntry[];
}

export interface JournalItem {
    time: string;
    sentence: string;
    kind: string;
    proof: string;
}

export interface JournalSession {
    sessionId: string;
    sessionName: string;
    startTime: string;
    items: JournalItem[];
}

export interface JournalAddition {
    date: string;
    session: JournalSession;
}

export interface PromptOrigin {
    kind: string;
    body?: string;
    senderTaskId?: string;
    asUser?: boolean;
}

export interface ContentPart {
    type: string;
    text?: string;
}

export interface LogLine {
    type?: string;
    timestamp?: string;
    customTitle?: string;
    rowSource?: string;
    origin?: PromptOrigin;
    message?: { content: string | ContentPart[] };
    attachment?: { type: string; origin?: PromptOrigin; prompt?: string | ContentPart[] };
}

export interface ChatPrompt {
    text: string;
    sentAt: Date;
}

function formatTwoDigits(value: number): string {
    return String(value).padStart(2, "0");
}

function formatLocalDate(moment: Date): string {
    return `${moment.getFullYear()}-${formatTwoDigits(moment.getMonth() + 1)}-${formatTwoDigits(moment.getDate())}`;
}

function formatLocalTime(moment: Date): string {
    return `${formatTwoDigits(moment.getHours())}:${formatTwoDigits(moment.getMinutes())}`;
}

function normalizeSpaces(text: string): string {
    const words = text.trim().split(/\s+/);
    return words.join(" ");
}

function parseLogLines(logText: string): LogLine[] {
    const logLines: LogLine[] = [];
    for (const rawLine of logText.split("\n")) {
        if (rawLine === "")
            continue;
        logLines.push(JSON.parse(rawLine));
    }
    return logLines;
}

function getContentText(content: string | ContentPart[]): string {
    if (typeof content === "string")
        return content;
    let text = "";
    for (const part of content) {
        if (part.type === "text")
            text += part.text;
    }
    return text;
}

// A typed prompt counts. A message from another chat counts. A subagent report does not.
function getPromptText(origin: PromptOrigin | undefined, content: string | ContentPart[]): string | undefined {
    if (origin === undefined)
        return undefined;
    if (origin.kind === "human")
        return getContentText(content);
    if (origin.kind === "plugin") {
        if (origin.asUser === true)
            return getContentText(content);
    }
    if (origin.kind !== "peer")
        return undefined;
    if (origin.senderTaskId !== undefined)
        return undefined;
    return origin.body;
}

// A built-in command such as /permissions has no origin on its log line.
function getLocalCommandText(logLine: LogLine): string | undefined {
    if (logLine.rowSource !== "local")
        return undefined;
    const text = getContentText(logLine.message!.content);
    const isCommand = text.startsWith("<command-name>");
    if (isCommand)
        return text;
    return undefined;
}

function getLinePromptText(logLine: LogLine): string | undefined {
    if (logLine.type === "user") {
        if (logLine.origin === undefined)
            return getLocalCommandText(logLine);
        return getPromptText(logLine.origin, logLine.message!.content);
    }
    if (logLine.attachment?.type === "queued_command")
        return getPromptText(logLine.attachment.origin, logLine.attachment.prompt!);
    return undefined;
}

function collectPrompts(logLines: LogLine[]): ChatPrompt[] {
    const prompts: ChatPrompt[] = [];
    for (const logLine of logLines) {
        const text = getLinePromptText(logLine);
        if (text === undefined)
            continue;
        prompts.push({ text: normalizeSpaces(text), sentAt: new Date(logLine.timestamp!) });
    }
    return prompts;
}

function findPromptIndex(prompts: ChatPrompt[], promptStart: string, firstIndex: number): number {
    const wantedStart = normalizeSpaces(promptStart);
    for (let index = firstIndex; index < prompts.length; index++) {
        const isMatch = prompts[index]!.text.startsWith(wantedStart);
        if (isMatch)
            return index;
    }
    for (let index = 0; index < prompts.length; index++) {
        const isMatch = prompts[index]!.text.startsWith(wantedStart);
        if (isMatch)
            return index;
    }
    for (let index = firstIndex; index < prompts.length; index++) {
        const isMatch = prompts[index]!.text.includes(wantedStart);
        if (isMatch)
            return index;
    }
    for (let index = 0; index < prompts.length; index++) {
        const isMatch = prompts[index]!.text.includes(wantedStart);
        if (isMatch)
            return index;
    }
    throw new Error(`no prompt in the chat log, in time order, starts with: ${promptStart}`);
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

// A chat with no name uses the first 6 words of its first prompt that is not a built-in command, else its id.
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
    // throw new Error("the chat has no name: it has no custom title and every prompt is a built-in command");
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

export function readGitOutput(folder: string, args: string[]): string {
    const result = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
    if (result.status !== 0)
        throw new Error(`git ${args.join(" ")} failed in ${folder}: ${result.stderr}`);
    return result.stdout;
}

export function findMainProjectFolder(projectRoot: string): string {
    const repositoryCheck = spawnSync("git", ["-C", projectRoot, "rev-parse", "--git-dir"], { encoding: "utf8" });
    if (repositoryCheck.status !== 0) {
        const isOutsideRepository = repositoryCheck.stderr.includes("not a git repository");
        if (isOutsideRepository)
            return projectRoot;
    }
    const worktreeList = readGitOutput(projectRoot, ["worktree", "list", "--porcelain"]);
    const firstLine = worktreeList.split("\n")[0]!;
    const mainEntry = firstLine.slice("worktree ".length);
    // A submodule lists its git data folder first: rev-parse turns that into the work folder.
    return readGitOutput(mainEntry, ["rev-parse", "--show-toplevel"]).trim();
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
