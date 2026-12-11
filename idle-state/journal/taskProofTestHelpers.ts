// test-helpers
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createEntry, createFolder, createHandoff, createRepo, executeCheck } from "./proofTestHelpers.ts";

export function createProjectWithTaskList(listId: string): string {
    const repo = createRepo();
    mkdirSync(join(repo, ".claude"));
    writeFileSync(join(repo, ".claude", "settings.json"), JSON.stringify({ env: { CLAUDE_CODE_TASK_LIST_ID: listId } }));
    return repo;
}

export function createConfigFolderWithTask(listId: string, taskNumber: number): string {
    const configFolder = createFolder();
    mkdirSync(join(configFolder, "tasks", listId), { recursive: true });
    writeFileSync(join(configFolder, "tasks", listId, `${taskNumber}.json`), "{}");
    return configFolder;
}

export function assertTaskProofPasses(proof: string, taskNumber: number): void {
    const configFolder = createConfigFolderWithTask("proj", taskNumber);
    const handoffPath = createHandoff([createEntry(proof)]);
    const result = executeCheck(handoffPath, createProjectWithTaskList("proj"), [], configFolder);
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

export function writeTaskListId(folder: string, listId: string): void {
    mkdirSync(join(folder, ".claude"));
    writeFileSync(join(folder, ".claude", "settings.json"), JSON.stringify({ env: { CLAUDE_CODE_TASK_LIST_ID: listId } }));
}
