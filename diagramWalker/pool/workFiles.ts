// The shared files of the debt pool. A caller holds the lock around each read-change-write.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { FileNamePick } from "../../skills/clear-debt-ratchet/applyFileNamePicks.ts";
import type { FunctionNamePick } from "../../skills/clear-debt-ratchet/applyFunctionNamePicks.ts";
import type { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { readListLines } from "../readListLines.ts";

export interface Job {
    walkName: string;
    chatName: string;
    workType: WorkType;
    filePath: string;
    lines: string[];
    heldPaths: string[];
    sentAtSeconds: number;
    isReleased: boolean;
    namePicks?: NamePicks;
}

// The picks of a released name job. The last job of its group applies them.
export interface NamePicks {
    functionPicks: FunctionNamePick[];
    filePicks: FileNamePick[];
}

export function getPoolFolder(repoFolder: string): string {
    return join(repoFolder, ".claude_hooks", "debtRatchet");
}

export function getQueuePath(repoFolder: string, workType: WorkType): string {
    return join(getPoolFolder(repoFolder), `queue-${workType}.txt`);
}

export function readLines(path: string): string[] {
    return readListLines(readFileSync(path, "utf8"));
}

export function writeLines(path: string, lines: string[]): void {
    writeFileSync(path, lines.join("\n"));
}

function getJobsPath(repoFolder: string): string {
    return join(getPoolFolder(repoFolder), "jobs.json");
}

export function readJobs(repoFolder: string): Job[] {
    return JSON.parse(readFileSync(getJobsPath(repoFolder), "utf8")).jobs;
}

export function writeJobs(repoFolder: string, jobs: Job[]): void {
    writeFileSync(getJobsPath(repoFolder), JSON.stringify({ jobs }));
}
