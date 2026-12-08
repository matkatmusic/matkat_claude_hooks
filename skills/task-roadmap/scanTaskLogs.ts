import { createReadStream, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { createInterface } from "node:readline";

export interface TaskEvent {
    time: string;
    sessionId: string;
    kind: "create" | "update";
    status: string;
    subject: string;
}

interface PendingCreate {
    time: string;
    sessionId: string;
    subject: string;
}

export interface LogFacts {
    sessionTitles: Map<string, string>;
    pendingCreates: Map<string, PendingCreate>;
    eventsByTaskNumber: Map<number, TaskEvent[]>;
}

interface ContentBlock {
    type: string;
    id: string;
    name: string;
    input: { taskId: string | number; status?: string; subject: string };
    tool_use_id: string;
    content: unknown;
}

interface LogRecord {
    type: string;
    customTitle: string;
    sessionId: string;
    timestamp: string;
    message?: { content?: unknown };
}

function getTaskLineMarkers(): string[] {
    return ["TaskCreate", "TaskUpdate", "customTitle", "Task #"];
}

export function formatRoadmapTime(isoTime: string): string {
    return new Date(isoTime).toISOString().slice(0, 19) + "Z";
}

function addTaskEvent(logFacts: LogFacts, taskNumber: number, taskEvent: TaskEvent): void {
    const events = logFacts.eventsByTaskNumber.get(taskNumber) ?? [];
    events.push(taskEvent);
    logFacts.eventsByTaskNumber.set(taskNumber, events);
}

function saveToolUse(block: ContentBlock, time: string, sessionId: string, logFacts: LogFacts): void {
    const formattedTime = formatRoadmapTime(time);
    if (block.name === "TaskUpdate") {
        const updateEvent: TaskEvent = { time: formattedTime, sessionId, kind: "update", status: block.input.status ?? "", subject: "" };
        addTaskEvent(logFacts, Number(block.input.taskId), updateEvent);
    }
    if (block.name === "TaskCreate")
        logFacts.pendingCreates.set(block.id, { time: formattedTime, sessionId, subject: block.input.subject });
}

function saveToolResult(block: ContentBlock, logFacts: LogFacts): void {
    const pendingCreate = logFacts.pendingCreates.get(block.tool_use_id);
    if (pendingCreate === undefined)
        return;
    const createdMatch = /Task #(\d+)/.exec(JSON.stringify(block.content));
    if (createdMatch === null)
        return;
    const createEvent: TaskEvent = { time: pendingCreate.time, sessionId: pendingCreate.sessionId, kind: "create", status: "", subject: pendingCreate.subject };
    addTaskEvent(logFacts, Number(createdMatch[1]), createEvent);
}

function saveContentBlocks(content: ContentBlock[], time: string, sessionId: string, logFacts: LogFacts): void {
    for (const block of content) {
        if (block.type === "tool_use")
            saveToolUse(block, time, sessionId, logFacts);
        if (block.type === "tool_result")
            saveToolResult(block, logFacts);
    }
}

function saveLogLine(line: string, sessionId: string, logFacts: LogFacts): void {
    const logRecord: LogRecord = JSON.parse(line);
    if (logRecord.type === "custom-title") {
        logFacts.sessionTitles.set(logRecord.sessionId, logRecord.customTitle);
        return;
    }
    const isRequestBlob = logRecord.type === "api-request-blob";
    if (isRequestBlob)
        return;
    const content = logRecord.message?.content;
    const isBlockList = Array.isArray(content);
    if (isBlockList)
        saveContentBlocks(content, logRecord.timestamp, sessionId, logFacts);
}

function containsTaskMarker(line: string): boolean {
    for (const marker of getTaskLineMarkers()) {
        const hasMarker = line.includes(marker);
        if (hasMarker)
            return true;
    }
    return false;
}

async function scanLogFile(filePath: string, logFacts: LogFacts): Promise<void> {
    const sessionId = basename(filePath, ".jsonl");
    const lineReader = createInterface({ input: createReadStream(filePath), crlfDelay: Infinity });
    for await (const line of lineReader) {
        const isLineOfInterest = containsTaskMarker(line);
        if (isLineOfInterest)
            saveLogLine(line, sessionId, logFacts);
    }
}

export async function scanLogFolders(transcriptFolders: string[]): Promise<LogFacts> {
    const logFacts: LogFacts = { sessionTitles: new Map(), pendingCreates: new Map(), eventsByTaskNumber: new Map() };
    for (const transcriptFolder of transcriptFolders) {
        for (const fileName of readdirSync(transcriptFolder)) {
            const isLogFile = fileName.endsWith(".jsonl");
            if (isLogFile)
                await scanLogFile(join(transcriptFolder, fileName), logFacts);
        }
    }
    return logFacts;
}
