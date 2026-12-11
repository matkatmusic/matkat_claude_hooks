// test-helpers
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function getFixedTime(): string {
    return "2026-11-15T10:20:30Z";
}

function buildElementLine(taskNumber: number, completed: string, isLast: boolean): string {
    const session = `[{"name": "chat ${taskNumber}", "workedOnTask": true}]`;
    const fields = `"taskNumber": ${taskNumber}, "started": "", "session": ${session}, "status": "Work, with a comma.", "branch": "", "lastUpdated": "2026-10-09T05:00:29Z", "blockedBy": "", "completed": "${completed}"`;
    return `    {${fields}}${isLast ? "" : ","}`;
}

export function writeRoadmapFixture(taskPairs: [number, string][]): string {
    const lines = ["["];
    for (const [index, [taskNumber, completed]] of taskPairs.entries())
        lines.push(buildElementLine(taskNumber, completed, index === taskPairs.length - 1));
    lines.push("]", "");
    const roadmapFile = `${mkdtempSync(`${tmpdir()}/mark-roadmap-`)}/roadmap.json`;
    writeFileSync(roadmapFile, lines.join("\n"));
    return roadmapFile;
}
