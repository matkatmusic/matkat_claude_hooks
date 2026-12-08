import type { TaskEvent } from "./scanTaskLogs.ts";

export interface RoadmapSession {
    name: string;
    workedOnTask: boolean;
}

export interface TaskFile {
    id: string;
    subject: string;
    description: string;
    status: string;
    blockedBy: string[];
    blocks: string[];
}

function compareTaskEvents(first: TaskEvent, second: TaskEvent): number {
    return first.time.localeCompare(second.time);
}

export function selectEventsOfTask(events: TaskEvent[], task: TaskFile): TaskEvent[] {
    const selectedEvents: TaskEvent[] = [];
    for (const taskEvent of events) {
        const isForeignCreate = taskEvent.kind === "create" && taskEvent.subject !== task.subject;
        if (!isForeignCreate)
            selectedEvents.push(taskEvent);
    }
    selectedEvents.sort(compareTaskEvents);
    return selectedEvents;
}

export function findFirstTime(events: TaskEvent[], kind: string, status: string): string {
    for (const taskEvent of events) {
        const isMatch = taskEvent.kind === kind && taskEvent.status === status;
        if (isMatch)
            return taskEvent.time;
    }
    return "";
}

export function findLastTime(events: TaskEvent[], kind: string, status: string): string {
    let lastTime = "";
    for (const taskEvent of events) {
        const isMatch = taskEvent.kind === kind && taskEvent.status === status;
        if (isMatch)
            lastTime = taskEvent.time;
    }
    return lastTime;
}

function findSessionByName(sessions: RoadmapSession[], name: string): RoadmapSession | undefined {
    for (const session of sessions) {
        if (session.name === name)
            return session;
    }
    return undefined;
}

export function buildSessions(events: TaskEvent[], sessionTitles: Map<string, string>): RoadmapSession[] {
    const sessions: RoadmapSession[] = [];
    for (const taskEvent of events) {
        const name = sessionTitles.get(taskEvent.sessionId) ?? taskEvent.sessionId.slice(0, 8);
        const knownSession = findSessionByName(sessions, name);
        const session = knownSession ?? { name, workedOnTask: false };
        if (taskEvent.kind === "update")
            session.workedOnTask = true;
        if (knownSession === undefined)
            sessions.push(session);
    }
    return sessions;
}
