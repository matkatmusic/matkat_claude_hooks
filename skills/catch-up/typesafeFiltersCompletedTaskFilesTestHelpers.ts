// test-helpers
import { writeFileSync } from "node:fs";

export function writeCompletedTaskFiles(tasksFolder: string, lastId: number): void {
    for (let id = 1; id <= lastId; id++)
        writeFileSync(`${tasksFolder}/${id}.json`, JSON.stringify({ id: String(id), subject: `Task ${id}`, status: "completed" }));
}

export function getNoMatchDecision(): { choice: string; probability: number } {
    return { choice: "none", probability: 0.99 };
}
