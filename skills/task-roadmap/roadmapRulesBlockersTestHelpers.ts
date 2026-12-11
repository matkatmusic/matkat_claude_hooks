// test-helpers
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateRoadmap } from "./checkRoadmap.ts";

export function buildEntry(taskNumber: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return { taskNumber, started: "", session: [], status: "", branch: "", lastUpdated: "", blockedBy: "", completed: "", ...overrides };
}

export function executeCheck(taskStatuses: Record<number, string>, entries: unknown[]) {
    const rootFolder = mkdtempSync(join(tmpdir(), "check-roadmap-"));
    const taskFolder = join(rootFolder, "tasks");
    mkdirSync(taskFolder);
    for (const [taskNumber, status] of Object.entries(taskStatuses))
        writeFileSync(join(taskFolder, `${taskNumber}.json`), JSON.stringify({ id: taskNumber, subject: "s", description: "d", status }));
    const roadmapFile = join(rootFolder, "roadmap.json");
    writeFileSync(roadmapFile, JSON.stringify(entries));
    return validateRoadmap(roadmapFile, taskFolder);
}

export function containsFailureText(failures: string[], text: string): boolean {
    for (const failure of failures) {
        const isMatch = failure.includes(text);
        if (isMatch)
            return true;
    }
    return false;
}
