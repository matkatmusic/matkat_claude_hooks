// test-helpers
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateRoadmap } from "./checkRoadmap.ts";

export function getCheckScriptPath(): string {
    return join(import.meta.dirname, "checkRoadmap.ts");
}

export function buildEntry(taskNumber: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return { taskNumber, started: "", session: [], status: "", branch: "", lastUpdated: "", blockedBy: "", completed: "", ...overrides };
}

export function createFixture(taskStatuses: Record<number, string>, roadmapText: string): { roadmapFile: string; taskFolder: string } {
    const rootFolder = mkdtempSync(join(tmpdir(), "check-roadmap-"));
    const taskFolder = join(rootFolder, "tasks");
    mkdirSync(taskFolder);
    for (const [taskNumber, status] of Object.entries(taskStatuses))
        writeFileSync(join(taskFolder, `${taskNumber}.json`), JSON.stringify({ id: taskNumber, subject: "s", description: "d", status }));
    const roadmapFile = join(rootFolder, "roadmap.json");
    writeFileSync(roadmapFile, roadmapText);
    return { roadmapFile, taskFolder };
}

export function executeCheck(taskStatuses: Record<number, string>, entries: unknown[]) {
    const fixture = createFixture(taskStatuses, JSON.stringify(entries));
    return validateRoadmap(fixture.roadmapFile, fixture.taskFolder);
}

export function assertValidateRoadmapThrows(fixture: { roadmapFile: string; taskFolder: string }): void {
    function validateFixture(): void {
        validateRoadmap(fixture.roadmapFile, fixture.taskFolder);
    }
    assert.throws(validateFixture);
}

export function containsFailureText(failures: string[], text: string): boolean {
    for (const failure of failures) {
        const isMatch = failure.includes(text);
        if (isMatch)
            return true;
    }
    return false;
}
