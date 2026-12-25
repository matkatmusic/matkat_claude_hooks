#!/usr/bin/env bun
// Usage: bun takeWork.ts <repoFolder> <walkName> [--type]. Prints the stored job of one walk.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { getWalkerLogPath } from "../walkerLog.ts";
import { computeDebt, isTestHelperFile } from "../../debt-ratchet/debtCompute.ts";
import { isPythonTestFile, isPythonTestHelperFile } from "../../debt-ratchet/debtPythonTestFile.ts";
import { getPythonCommand, isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { createTeamFileLock, removeTeamFileLock } from "../../shared/fileLock.ts";
import { buildImporterMap } from "../../skills/clear-debt-ratchet/importerMap.ts";
import { listFilesToRename } from "../../skills/clear-debt-ratchet/renameList.ts";
import { readStatsIfPresent } from "../../skills/clear-debt-ratchet/listedFiles.ts";
import { listPythonPaths } from "../../skills/clear-debt-ratchet/renamePythonFunction.ts";
import { readEditedFilePaths } from "../../skills/clear-debt-ratchet/listPromptGroups.ts";
import { getDebtFile } from "../../skills/clear-debt-ratchet/stuckItems.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { findPromptPath } from "./printWorkInstructions.ts";
import { getPoolFolder, getQueuePath, readJobs, readLines, writeJobs, writeLines, type Job } from "./workFiles.ts";

export type WorkChoice = Pick<Job, "workType" | "filePath" | "lines" | "heldPaths">;

function getPythonImportersCode(): string {
    return `import json, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from splitPythonImporters import listImporters
request = json.load(sys.stdin)
importers = listImporters(request["files"], Path(request["file"]).resolve())
print(json.dumps([str(path) for path, _, _ in importers]))
`;
}

// // A job of an exclusive type may change other files, so it runs alone.
// // A job of an exclusive type takes only the lines of its type.
// function isExclusiveType(workType: WorkType): boolean {
//     const exclusiveTypes = [WorkType.FileName, WorkType.LongFile, WorkType.FunctionName];
//     return exclusiveTypes.includes(workType);
// }

// The program renames files and uses after the last pick, so no other type may edit then.
function isNameType(workType: WorkType): boolean {
    return [WorkType.FileName, WorkType.SameFunctionName, WorkType.FunctionName].includes(workType);
}

function isAllowedBesideJob(workType: WorkType, openJob: Job): boolean {
    // Two helpers can repair the same source file two times, so failing tests run one at a time.
    if (workType === WorkType.FailingTest)
        return openJob.workType !== WorkType.FailingTest;
    if (openJob.workType === workType)
        return true;
    if (isNameType(workType))
        return false;
    return !isNameType(openJob.workType);
}

function isAllowedBesideJobs(workType: WorkType, openJobs: Job[]): boolean {
    for (const openJob of openJobs) {
        if (!isAllowedBesideJob(workType, openJob))
            return false;
    }
    return true;
}

function listOpenJobs(repoFolder: string): Job[] {
    const openJobs: Job[] = [];
    for (const job of readJobs(repoFolder)) {
        if (!job.isReleased)
            openJobs.push(job);
    }
    return openJobs;
}

// function isAnyJobExclusive(jobs: Job[]): boolean {
//     for (const job of jobs) {
//         if (isExclusiveType(job.workType))
//             return true;
//     }
//     return false;
// }

// The diagram now holds the order of the types: each pool call takes one type.
// // The order of the work: file renames, then file splits, then all other debt.
// function getPhase(workType: WorkType): number {
//     if (workType === WorkType.FileName)
//         return 1;
//     if (workType === WorkType.LongFile)
//         return 2;
//     return 3;
// }
//
// // A queued line counts also while a held file blocks it.
// function isEarlierPhaseUnfinished(repoFolder: string, workType: WorkType, openJobs: Job[]): boolean {
//     const phase = getPhase(workType);
//     for (const openJob of openJobs) {
//         if (getPhase(openJob.workType) < phase)
//             return true;
//     }
//     for (const queuedType of Object.values(WorkType)) {
//         if (getPhase(queuedType) >= phase)
//             continue;
//         if (readLines(getQueuePath(repoFolder, queuedType)).length > 0)
//             return true;
//     }
//     return false;
// }

function listPathsOfJobs(jobs: Job[]): Set<string> {
    const paths = new Set<string>();
    for (const job of jobs) {
        for (const path of job.heldPaths)
            paths.add(path);
    }
    return paths;
}

function isAnyPathHeld(paths: string[], heldByOpenJobs: Set<string>): boolean {
    for (const path of paths) {
        if (heldByOpenJobs.has(path))
            return true;
    }
    return false;
}

// Built at the first long file line, then kept for the one pick.
interface ImporterSearch {
    typeScriptImporters?: Map<string, Set<string>>;
    pythonPaths?: string[];
}

function listTypeScriptImporters(repoFolder: string, filePath: string, search: ImporterSearch): string[] {
    search.typeScriptImporters ??= buildImporterMap(listTypeScriptFiles(repoFolder));
    return [...(search.typeScriptImporters.get(filePath) ?? [])];
}

function listTypeScriptFiles(repoFolder: string): string[] {
    const typeScriptFiles: string[] = [];
    for (const path of listFilesToScan(repoFolder)) {
        if (path.endsWith(".ts"))
            typeScriptFiles.push(path);
    }
    return typeScriptFiles;
}

function listPythonImporters(repoFolder: string, filePath: string, search: ImporterSearch): string[] {
    search.pythonPaths ??= listPythonPaths(repoFolder).parsedPaths;
    const [command, ...commandArguments] = getPythonCommand();
    const scriptFolder = resolve(import.meta.dirname, "../../skills/clear-debt-ratchet");
    const input = JSON.stringify({ files: search.pythonPaths, file: filePath });
    const run = spawnSync(command, [...commandArguments, "-B", "-c", getPythonImportersCode(), scriptFolder], { input, encoding: "utf8" });
    if (run.status !== 0)
        throw new Error(`listImporters failed: ${run.stderr}`);
    return JSON.parse(run.stdout);
}

function listImporterPaths(repoFolder: string, filePath: string, search: ImporterSearch): string[] {
    if (isPythonFile(filePath))
        return listPythonImporters(repoFolder, filePath, search);
    return listTypeScriptImporters(repoFolder, filePath, search);
}

function listHeldPaths(repoFolder: string, workType: WorkType, filePath: string, search: ImporterSearch): string[] {
    // The pick renames the file and its test files.
    if (workType === WorkType.FileName)
        return listFilesToRename(filePath, new Map());
    // A long file job has no prompt file.
    // if (workType === WorkType.LongFile)
    //     return [filePath];
    // if (workType === WorkType.FailingTest)
    //     return [filePath];
    const changesOnlyItsFile = [WorkType.FailingTest, WorkType.RenameLeftover].includes(workType);
    if (changesOnlyItsFile)
        return [filePath];
    // if (workType === WorkType.LongFile)
    // A moved global and a rename by hand also change the files that import the file.
    const changesImporters = [WorkType.LongFile, WorkType.TopLevelFileDebt, WorkType.FileNameByHand].includes(workType);
    if (changesImporters)
        return [...new Set([...listFilesToRename(filePath, new Map()), ...listImporterPaths(repoFolder, filePath, search)])];
    const promptPath = findPromptPath(repoFolder, filePath);
    if (promptPath === undefined)
        return [filePath];
    const editedPaths = readEditedFilePaths(promptPath, repoFolder);
    return [...new Set([filePath, ...editedPaths])];
}

function listLinesOfFile(repoFolder: string, workType: WorkType, filePath: string): string[] {
    const lines: string[] = [];
    for (const line of readLines(getQueuePath(repoFolder, workType))) {
        if (getDebtFile(line) === filePath)
            lines.push(line);
    }
    return lines;
}

// A job takes the lines of its type only: the step of each later type needs the others.
// function listSharedLinesOfFile(repoFolder: string, filePath: string): string[] {
//     const lines: string[] = [];
//     for (const workType of Object.values(WorkType)) {
//         if (!isExclusiveType(workType))
//             lines.push(...listLinesOfFile(repoFolder, workType, filePath));
//     }
//     return lines;
// }

function isTestSideFile(filePath: string): boolean {
    if (!isPythonFile(filePath)) {
        const hasTestName = /\.(test|spec)\.ts$/.test(filePath);
        return hasTestName || isTestHelperFile(filePath);
    }
    return isPythonTestFile(filePath) || isPythonTestHelperFile(filePath);
}

// The test files and helper files that the job of a source file owns.
function listOwnedPaths(repoFolder: string, workType: WorkType, filePath: string): string[] {
    // the facts of a name pick job are built for one file
    const ownsNothing = [WorkType.FunctionName, WorkType.SameFunctionName, WorkType.FileName,WorkType.FailingTest, WorkType.RenameLeftover, WorkType.LongFile, WorkType.TopLevelFileDebt, WorkType.FileNameByHand].includes(workType);
    // only the job of a source file owns files
    if (ownsNothing || isTestSideFile(filePath))
        return [];
    const promptPath = findPromptPath(repoFolder, filePath);
    if (promptPath === undefined)
        return [];
    const ownedPaths: string[] = [];
    for (const path of readEditedFilePaths(promptPath, repoFolder)) {
        // a new test file is in the list before it is on the disk
        const isOnDisk = path !== filePath && !isFileGone(path);
        if (isOnDisk && isTestSideFile(path))
            ownedPaths.push(path);
    }
    return ownedPaths;
}

// ponytail: reads each prompt file once for each queued file; keep a map if a pick gets slow.
function listPathsOwnedByQueuedFiles(repoFolder: string, workType: WorkType): Set<string> {
    const queuedPaths = new Set<string>();
    for (const line of readLines(getQueuePath(repoFolder, workType)))
        queuedPaths.add(getDebtFile(line));
    const ownedPaths = new Set<string>();
    for (const queuedPath of queuedPaths) {
        if (isFileGone(queuedPath))
            continue;
        for (const path of listOwnedPaths(repoFolder, workType, queuedPath))
            ownedPaths.add(path);
    }
    return ownedPaths;
}

function buildChoice(repoFolder: string, workType: WorkType, filePath: string, heldPaths: string[]): WorkChoice {
    // if (isExclusiveType(workType))
    //     return { workType, filePath, lines: listLinesOfFile(repoFolder, workType, filePath), heldPaths };
    // return { workType, filePath, lines: listSharedLinesOfFile(repoFolder, filePath), heldPaths };
    // return { workType, filePath, lines: listLinesOfFile(repoFolder, workType, filePath), heldPaths };
    const lines = listLinesOfFile(repoFolder, workType, filePath);
    for (const path of listOwnedPaths(repoFolder, workType, filePath))
        lines.push(...listLinesOfFile(repoFolder, workType, path));
    return { workType, filePath, lines, heldPaths };
}

// a helper of another job can remove or rename a queued file
function isFileGone(filePath: string): boolean {
    return readStatsIfPresent(filePath) === undefined;
}

// another job can write the test file after the line went to the queue
function isTestMadeSince(line: string): boolean {
    if (!line.endsWith(": missing test"))
        return false;
    return !computeDebt(getDebtFile(line), false)!.missingTest;
}

function getDropReason(line: string): string | undefined {
    if (isFileGone(getDebtFile(line)))
        return "the file is gone";
    if (isTestMadeSince(line))
        return "the test file exists";
    return undefined;
}

// A job for a gone file ends on the needs-attention list, so its lines leave the queue.
export function removeGoneLines(repoFolder: string, workType: WorkType): void {
    const lockedPath = join(getPoolFolder(repoFolder), "jobs.json");
    createTeamFileLock(lockedPath);
    const queuePath = getQueuePath(repoFolder, workType);
    const keptLines: string[] = [];
    for (const line of readLines(queuePath)) {
        const dropReason = getDropReason(line);
        if (dropReason === undefined)
            keptLines.push(line);
        else
            appendFileSync(getWalkerLogPath(repoFolder), `Dropped, ${dropReason}: ${line}\n`);
    }
    writeLines(queuePath, keptLines);
    removeTeamFileLock(lockedPath);
}

function selectWorkOfType(repoFolder: string, workType: WorkType, heldByOpenJobs: Set<string>, search: ImporterSearch): WorkChoice | undefined {
    const ownedPaths = listPathsOwnedByQueuedFiles(repoFolder, workType);
    for (const line of readLines(getQueuePath(repoFolder, workType))) {
        const filePath = getDebtFile(line);
        // the job of its source file takes the lines of an owned file
        const isTaken = heldByOpenJobs.has(filePath) || ownedPaths.has(filePath);
        if (isTaken)
            continue;
        // // a helper of another job removed its folder: git cannot run there
        // const isFolderGone = readStatsIfPresent(dirname(filePath)) === undefined;
        // if (isFolderGone)
        //     continue;
        if (isFileGone(filePath))
            continue;
        const heldPaths = listHeldPaths(repoFolder, workType, filePath, search);
        if (!isAnyPathHeld(heldPaths, heldByOpenJobs))
            return buildChoice(repoFolder, workType, filePath, heldPaths);
    }
    return undefined;
}

// Stores nothing and takes no lock.
export function selectNextWork(repoFolder: string, workType: WorkType): WorkChoice | undefined {
    const openJobs = listOpenJobs(repoFolder);
    // if (isAnyJobExclusive(openJobs))
    //     return undefined;
    const heldByOpenJobs = listPathsOfJobs(openJobs);
    const search: ImporterSearch = {};
    // for (const workType of Object.values(WorkType)) {
    //     // const mustRunAlone = isExclusiveType(workType) && openJobs.length > 0;
    //     // if (mustRunAlone)
    //     if (!isAllowedBesideJobs(workType, openJobs))
    //         continue;
    //     if (isEarlierPhaseUnfinished(repoFolder, workType, openJobs))
    //         continue;
    //     const choice = selectWorkOfType(repoFolder, workType, heldByOpenJobs, search);
    //     if (choice !== undefined)
    //         return choice;
    // }
    // return undefined;
    if (!isAllowedBesideJobs(workType, openJobs))
        return undefined;
    return selectWorkOfType(repoFolder, workType, heldByOpenJobs, search);
}

function removeQueuedLinesOfType(repoFolder: string, workType: WorkType, filePath: string): void {
    const queuePath = getQueuePath(repoFolder, workType);
    const keptLines: string[] = [];
    for (const line of readLines(queuePath)) {
        if (getDebtFile(line) !== filePath)
            keptLines.push(line);
    }
    writeLines(queuePath, keptLines);
}

// function removeQueuedLinesOfFile(repoFolder: string, filePath: string): void {
//     for (const workType of Object.values(WorkType))
//         removeQueuedLinesOfType(repoFolder, workType, filePath);
// }

// One file name pick renames the file and its test files.
function removeQueuedNameLinesOfPair(repoFolder: string, job: Job): void {
    if (job.workType !== WorkType.FileName)
        return;
    for (const path of job.heldPaths)
        removeQueuedLinesOfType(repoFolder, WorkType.FileName, path);
}

function findJobOfWalk(repoFolder: string, walkName: string): Job | undefined {
    for (const job of readJobs(repoFolder)) {
        if (job.walkName === walkName)
            return job;
    }
    return undefined;
}

function storeNextJob(repoFolder: string, walkName: string, chatName: string, workType: WorkType): Job | undefined {
    const choice = selectNextWork(repoFolder, workType);
    if (choice === undefined)
        return undefined;
    const job: Job = { walkName, chatName, ...choice, sentAtSeconds: Math.floor(Date.now() / 1000), isReleased: false };
    // removeQueuedLinesOfFile(repoFolder, job.filePath);
    // removeQueuedLinesOfType(repoFolder, job.workType, job.filePath);
    // the job's lines can name its test files too
    for (const line of job.lines)
        removeQueuedLinesOfType(repoFolder, job.workType, getDebtFile(line));
    removeQueuedNameLinesOfPair(repoFolder, job);
    writeJobs(repoFolder, [...readJobs(repoFolder), job]);
    return job;
}

export function popNextWork(repoFolder: string, walkName: string, chatName: string, workType: WorkType): Job | undefined {
    removeGoneLines(repoFolder, workType);
    const lockedPath = join(getPoolFolder(repoFolder), "jobs.json");
    createTeamFileLock(lockedPath);
    let job = findJobOfWalk(repoFolder, walkName);
    if (job === undefined)
        job = storeNextJob(repoFolder, walkName, chatName, workType);
    removeTeamFileLock(lockedPath);
    return job;
}

function main(): void {
    const [repoFolder, walkName, flag] = process.argv.slice(2);
    if (walkName === undefined)
        throw new Error("Usage: bun takeWork.ts <repoFolder> <walkName> [--type]");
    const job = findJobOfWalk(repoFolder, walkName);
    if (job === undefined)
        return;
    if (flag === "--type")
        console.log(job.workType);
    else
        console.log(job.lines.join("\n"));
}

if (import.meta.main)
    main();
