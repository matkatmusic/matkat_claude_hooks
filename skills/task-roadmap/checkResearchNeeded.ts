import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { formatRoadmapTime } from "./scanTaskLogs.ts";
import type { RoadmapSession } from "./taskEvents.ts";

export interface FactsArguments {
    taskFolder: string;
    transcriptFolders: string[];
    repoFolders: string[];
    roadmapFile: string;
    factsFile: string;
    fullRun: boolean;
}

export interface RoadmapEntry {
    taskNumber: number;
    started: string;
    session: RoadmapSession[];
    status: string;
    branch: string;
    lastUpdated: string;
    blockedBy: number | string;
    completed: string;
}

export function readOldRoadmap(roadmapFile: string): Map<number, RoadmapEntry> {
    const oldEntries = new Map<number, RoadmapEntry>();
    const roadmapExists = existsSync(roadmapFile);
    if (!roadmapExists)
        return oldEntries;
    const entries: RoadmapEntry[] = JSON.parse(readFileSync(roadmapFile, "utf8"));
    for (const entry of entries)
        oldEntries.set(entry.taskNumber, entry);
    return oldEntries;
}

function readNewestBranchCommitTime(repoFolder: string, branch: string): string {
    const output = execFileSync("git", ["-C", repoFolder, "for-each-ref", "--format=%(committerdate:iso-strict)", `refs/heads/${branch}`], { encoding: "utf8" });
    let newestTime = "";
    for (const line of output.split("\n")) {
        const newestCandidate = line === "" ? "" : formatRoadmapTime(line);
        if (newestCandidate > newestTime)
            newestTime = newestCandidate;
    }
    return newestTime;
}

function isBranchCommitNewer(oldEntry: RoadmapEntry, repoFolders: string[]): boolean {
    if (oldEntry.branch === "")
        return false;
    for (const repoFolder of repoFolders) {
        const newestTime = readNewestBranchCommitTime(repoFolder, oldEntry.branch);
        if (newestTime > oldEntry.lastUpdated)
            return true;
    }
    return false;
}

function containsCommitMentioningTask(taskNumber: number, lastUpdated: string, repoFolders: string[]): boolean {
    // ponytail: a number can belong to another list, a wrong hit only costs research
    const gitArguments = ["log", "--all", "-E", `--grep=#${taskNumber}([^0-9]|$)`, "--format=%H", "-1"];
    if (lastUpdated !== "")
        gitArguments.push(`--since=${lastUpdated}`);
    for (const repoFolder of repoFolders) {
        const output = execFileSync("git", ["-C", repoFolder, ...gitArguments], { encoding: "utf8" });
        if (output !== "")
            return true;
    }
    return false;
}

function isResearchNeededWithoutGit(lastEvent: string, oldEntry: RoadmapEntry, openTaskNumbers: Set<number>): boolean {
    const isEventNewer = lastEvent > oldEntry.lastUpdated;
    const isBlockerNumber = typeof oldEntry.blockedBy === "number";
    const isBlockerGone = isBlockerNumber && !openTaskNumbers.has(oldEntry.blockedBy as number);
    return isEventNewer || isBlockerGone;
}

export function isResearchNeeded(taskNumber: number, lastEvent: string, oldEntry: RoadmapEntry | null, args: FactsArguments, openTaskNumbers: Set<number>): boolean {
    if (args.fullRun)
        return true;
    if (oldEntry === null)
        return true;
    const needsResearchWithoutGit = isResearchNeededWithoutGit(lastEvent, oldEntry, openTaskNumbers);
    if (needsResearchWithoutGit)
        return true;
    const hasBranchCommit = isBranchCommitNewer(oldEntry, args.repoFolders);
    if (hasBranchCommit)
        return true;
    return containsCommitMentioningTask(taskNumber, oldEntry.lastUpdated, args.repoFolders);
}
