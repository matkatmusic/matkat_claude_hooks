// test-helpers Builds hand-made debt logs and a started pool folder for sortDebt.ts.
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DebtLog } from "../../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { getQueuePath, readLines } from "./workFiles.ts";

export function createStartedRepo(): string {
    const repoFolder = mkdtempSync(join(tmpdir(), "sortDebt-"));
    execFileSync("bun", [join(import.meta.dir, "attentionList.ts"), "start", repoFolder]);
    return repoFolder;
}

export function buildLogOfFile(filePath: string, messages: string[], lineCount: number, missingTest: boolean): DebtLog {
    const eslintMessages: { line: number; column: number; message: string }[] = [];
    for (const message of messages)
        eslintMessages.push({ line: eslintMessages.length + 1, column: 1, message });
    const detail = { eslintLines: [], eslintMessages, longCommentLines: [], lineCount, missingTest };
    return { files: { [filePath]: 1 }, total: 1, details: { [filePath]: detail } };
}

export function readQueues(repoFolder: string): Record<string, string[]> {
    const queues: Record<string, string[]> = {};
    for (const workType of Object.values(WorkType))
        queues[workType] = readLines(getQueuePath(repoFolder, workType));
    return queues;
}

export function buildEmptyQueues(): Record<string, string[]> {
    const queues: Record<string, string[]> = {};
    for (const workType of Object.values(WorkType))
        queues[workType] = [];
    return queues;
}
