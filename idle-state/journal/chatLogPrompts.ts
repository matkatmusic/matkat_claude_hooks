import type { ChatPrompt, ContentPart, LogLine, PromptOrigin } from "./journalTypes.ts";

function normalizeSpaces(text: string): string {
    const words = text.trim().split(/\s+/);
    return words.join(" ");
}

export function parseLogLines(logText: string): LogLine[] {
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

export function collectPrompts(logLines: LogLine[]): ChatPrompt[] {
    const prompts: ChatPrompt[] = [];
    for (const logLine of logLines) {
        const text = getLinePromptText(logLine);
        if (text === undefined)
            continue;
        prompts.push({ text: normalizeSpaces(text), sentAt: new Date(logLine.timestamp!) });
    }
    return prompts;
}

function findStartsWithIndex(prompts: ChatPrompt[], wantedStart: string, firstIndex: number): number {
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
    return -1;
}

function findIncludesIndex(prompts: ChatPrompt[], wantedText: string, firstIndex: number): number {
    for (let index = firstIndex; index < prompts.length; index++) {
        const isMatch = prompts[index]!.text.includes(wantedText);
        if (isMatch)
            return index;
    }
    for (let index = 0; index < prompts.length; index++) {
        const isMatch = prompts[index]!.text.includes(wantedText);
        if (isMatch)
            return index;
    }
    return -1;
}

export function findPromptIndex(prompts: ChatPrompt[], promptStart: string, firstIndex: number): number {
    const wantedStart = normalizeSpaces(promptStart);
    const startsWithIndex = findStartsWithIndex(prompts, wantedStart, firstIndex);
    if (startsWithIndex !== -1)
        return startsWithIndex;
    const includesIndex = findIncludesIndex(prompts, wantedStart, firstIndex);
    if (includesIndex !== -1)
        return includesIndex;
    throw new Error(`no prompt in the chat log, in time order, starts with: ${promptStart}`);
}
