#!/usr/bin/env bun
// Collects the facts of the open tasks into one JSON file for the task-roadmap workflow.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isResearchNeeded, readOldRoadmap, type FactsArguments, type RoadmapEntry } from "./checkResearchNeeded.ts";
import { formatRoadmapTime, scanLogFolders, type LogFacts } from "./scanTaskLogs.ts";
import { buildSessions, findFirstTime, findLastTime, selectEventsOfTask, type RoadmapSession, type TaskFile } from "./taskEvents.ts";

interface OpenTaskFacts {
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

interface ClosedTask {
    taskNumber: number;
    completedAt: string;
}

export interface FactsCounts {
    openCount: number;
    needsResearchCount: number;
    closedCount: number;
    noCreateTimeCount: number;
}

export function readTaskFiles(taskFolder: string): Map<number, TaskFile> {
    const tasksByNumber = new Map<number, TaskFile>();
    for (const fileName of readdirSync(taskFolder)) {
        const isTaskFile = fileName.endsWith(".json");
        if (!isTaskFile)
            continue;
        const task: TaskFile = JSON.parse(readFileSync(join(taskFolder, fileName), "utf8"));
        tasksByNumber.set(Number(task.id), task);
    }
    return tasksByNumber;
}

function compareTaskFiles(first: TaskFile, second: TaskFile): number {
    return Number(first.id) - Number(second.id);
}

function listOpenTasks(tasksByNumber: Map<number, TaskFile>): TaskFile[] {
    const openTasks: TaskFile[] = [];
    for (const task of tasksByNumber.values()) {
        if (task.status !== "completed")
            openTasks.push(task);
    }
    openTasks.sort(compareTaskFiles);
    return openTasks;
}

function buildOpenTaskFact(task: TaskFile, args: FactsArguments, logFacts: LogFacts, oldEntries: Map<number, RoadmapEntry>, openTaskNumbers: Set<number>): OpenTaskFacts {
    const taskNumber = Number(task.id);
    const events = selectEventsOfTask(logFacts.eventsByTaskNumber.get(taskNumber) ?? [], task);
    const lastEvent = events.length === 0 ? "" : events[events.length - 1].time;
    const oldEntry = oldEntries.get(taskNumber) ?? null;
    const needsResearch = isResearchNeeded(taskNumber, lastEvent, oldEntry, args, openTaskNumbers);
    const created = findFirstTime(events, "create", "");
    const markedInProgress = findFirstTime(events, "update", "in_progress");
    const sessions = buildSessions(events, logFacts.sessionTitles);
    return { taskNumber, subject: task.subject, description: task.description, listStatus: task.status, blockedBy: task.blockedBy, blocks: task.blocks, created, markedInProgress, lastEvent, sessions, needsResearch, oldEntry };
}

function listOpenTaskFacts(args: FactsArguments, openTasks: TaskFile[], logFacts: LogFacts, oldEntries: Map<number, RoadmapEntry>): OpenTaskFacts[] {
    const openTaskNumbers = new Set<number>();
    for (const task of openTasks)
        openTaskNumbers.add(Number(task.id));
    const openTaskFacts: OpenTaskFacts[] = [];
    for (const task of openTasks)
        openTaskFacts.push(buildOpenTaskFact(task, args, logFacts, oldEntries, openTaskNumbers));
    return openTaskFacts;
}

function isClosedSinceLastRun(oldEntry: RoadmapEntry, tasksByNumber: Map<number, TaskFile>): boolean {
    if (oldEntry.completed !== "")
        return false;
    const task = tasksByNumber.get(oldEntry.taskNumber);
    const isStillOpen = task !== undefined && task.status !== "completed";
    return !isStillOpen;
}

function listClosedSinceLastRun(oldEntries: Map<number, RoadmapEntry>, tasksByNumber: Map<number, TaskFile>, logFacts: LogFacts): ClosedTask[] {
    const nowTime = formatRoadmapTime(new Date().toISOString());
    const closedTasks: ClosedTask[] = [];
    for (const oldEntry of oldEntries.values()) {
        const isClosed = isClosedSinceLastRun(oldEntry, tasksByNumber);
        if (!isClosed)
            continue;
        const events = logFacts.eventsByTaskNumber.get(oldEntry.taskNumber) ?? [];
        const completedAt = findLastTime(events, "update", "completed") || nowTime;
        closedTasks.push({ taskNumber: oldEntry.taskNumber, completedAt });
    }
    return closedTasks;
}

export async function collectTaskFacts(args: FactsArguments): Promise<FactsCounts> {
    const tasksByNumber = readTaskFiles(args.taskFolder);
    const logFacts = await scanLogFolders(args.transcriptFolders);
    const oldEntries = readOldRoadmap(args.roadmapFile);
    const openTasks = listOpenTasks(tasksByNumber);
    const openTaskFacts = listOpenTaskFacts(args, openTasks, logFacts, oldEntries);
    const closedSinceLastRun = listClosedSinceLastRun(oldEntries, tasksByNumber, logFacts);
    mkdirSync(dirname(args.factsFile), { recursive: true });
    writeFileSync(args.factsFile, JSON.stringify({ openTasks: openTaskFacts, closedSinceLastRun }, null, 2));
    return countFacts(openTaskFacts, closedSinceLastRun);
}

function countFacts(openTaskFacts: OpenTaskFacts[], closedSinceLastRun: ClosedTask[]): FactsCounts {
    let needsResearchCount = 0;
    let noCreateTimeCount = 0;
    for (const openTaskFact of openTaskFacts) {
        if (openTaskFact.needsResearch)
            needsResearchCount++;
        if (openTaskFact.created === "")
            noCreateTimeCount++;
    }
    return { openCount: openTaskFacts.length, needsResearchCount, closedCount: closedSinceLastRun.length, noCreateTimeCount };
}

async function main(): Promise<void> {
    const counts = await collectTaskFacts(JSON.parse(process.argv[2]));
    process.stdout.write(`open ${counts.openCount}, needsResearch ${counts.needsResearchCount}, closedSinceLastRun ${counts.closedCount}, no create time ${counts.noCreateTimeCount}\n`);
}

if (import.meta.main) {
    main();
}
