import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RoadmapEntry } from "./checkResearchNeeded.ts";
import { collectTaskFacts } from "./collectTaskFacts.ts";
import type { RoadmapSession } from "./taskEvents.ts";

export interface Fixture {
    taskFolder: string;
    transcriptFolder: string;
    roadmapFile: string;
    factsFile: string;
}

export function createFixture(): Fixture {
    const rootFolder = mkdtempSync(join(tmpdir(), "collect-facts-"));
    const taskFolder = join(rootFolder, "tasks");
    const transcriptFolder = join(rootFolder, "logs");
    mkdirSync(taskFolder);
    mkdirSync(transcriptFolder);
    return { taskFolder, transcriptFolder, roadmapFile: join(rootFolder, "roadmap.json"), factsFile: join(rootFolder, "work", "facts.json") };
}

export function writeTaskFile(fixture: Fixture, taskNumber: number, status: string): void {
    const task = { id: String(taskNumber), subject: `subject ${taskNumber}`, description: `description ${taskNumber}`, status, blockedBy: [], blocks: [] };
    writeFileSync(join(fixture.taskFolder, `${taskNumber}.json`), JSON.stringify(task));
}

export function buildCreateLines(taskNumber: number, time: string): string[] {
    const toolUseId = `toolu_${taskNumber}`;
    const toolUseBlock = { type: "tool_use", id: toolUseId, name: "TaskCreate", input: { subject: `subject ${taskNumber}` } };
    const toolResultBlock = { type: "tool_result", tool_use_id: toolUseId, content: `Task #${taskNumber} created successfully: subject ${taskNumber}` };
    return [
        JSON.stringify({ type: "assistant", timestamp: time, message: { content: [toolUseBlock] } }),
        JSON.stringify({ type: "user", timestamp: time, message: { content: [toolResultBlock] } }),
    ];
}

export function buildUpdateLine(taskNumber: number, status: string, time: string): string {
    const toolUseBlock = { type: "tool_use", id: `toolu_update_${status}`, name: "TaskUpdate", input: { taskId: String(taskNumber), status } };
    return JSON.stringify({ type: "assistant", timestamp: time, message: { content: [toolUseBlock] } });
}

export function writeLog(fixture: Fixture, sessionId: string, lines: string[]): void {
    writeFileSync(join(fixture.transcriptFolder, `${sessionId}.jsonl`), lines.join("\n") + "\n");
}

export function buildOldEntry(taskNumber: number, overrides: Partial<RoadmapEntry>): RoadmapEntry {
    return { taskNumber, started: "", session: [], status: "", branch: "", lastUpdated: "2026-11-12T00:00:00Z", blockedBy: "", completed: "", ...overrides };
}

export function writeOldRoadmap(fixture: Fixture, entries: RoadmapEntry[]): void {
    writeFileSync(fixture.roadmapFile, JSON.stringify(entries));
}

export interface CollectedOpenTask {
    taskNumber: number;
    subject: string;
    description: string;
    listStatus: string;
    blockedBy: string[];
    blocks: string[];
    created: string;
    markedInProgress: string;
    lastEvent: string;
    sessions: RoadmapSession[];
    needsResearch: boolean;
    oldEntry: RoadmapEntry | null;
}

export interface CollectedFacts {
    openTasks: CollectedOpenTask[];
    closedSinceLastRun: { taskNumber: number; completedAt: string }[];
}

export async function executeCollect(fixture: Fixture, fullRun = false, repoFolders: string[] = []): Promise<CollectedFacts> {
    await collectTaskFacts({
        taskFolder: fixture.taskFolder,
        transcriptFolders: [fixture.transcriptFolder],
        repoFolders,
        roadmapFile: fixture.roadmapFile,
        factsFile: fixture.factsFile,
        fullRun,
    });
    return JSON.parse(readFileSync(fixture.factsFile, "utf8"));
}

// export { executeCollect as runCollect };
// The old name stays exported: other files import it.
