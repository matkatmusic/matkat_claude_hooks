#!/usr/bin/env bun
// Usage: bun releaseWork.ts <repoFolder> <walkName> [<functionNamePicks> <fileNamePicks> <jobFailureReason>]. Ends the job of one walk.
import { existsSync, mkdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
// import { join, resolve } from "node:path";
import { dirname, join, relative, resolve } from "node:path";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { listOldNameLines } from "../../skills/clear-debt-ratchet/renameLeftovers.ts";
import { readGitLines } from "../../skills/clear-debt-ratchet/repoFiles.ts";
import { readTextIfPresent } from "../../skills/clear-debt-ratchet/listedFiles.ts";
import { listTwinDefinitions, listTwinNames } from "./listNameFacts.ts";
import { buildSingleChatName } from "../../claude-tmux/individualSession/singleChat.ts";
import { createTeamFileLock, removeTeamFileLock } from "../../shared/fileLock.ts";
import type { RefusedFileNamePick } from "../../skills/clear-debt-ratchet/applyFileNamePicks.ts";
// import { readPicksFromText, type RefusedFunctionNamePick } from "../../skills/clear-debt-ratchet/applyFunctionNamePicks.ts";
import { type RefusedFunctionNamePick } from"../../skills/clear-debt-ratchet/applyFunctionNamePicks.ts";
import { getDebtFile } from "../../skills/clear-debt-ratchet/stuckItems.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { applyNamePicks, isOldNameStillDefined, readFilePicks, readFunctionPicks } from "../applyNamePicks.ts";
import { addAttentionLines, readAttentionEntries, readRefusedPicks, removeAttentionEntries, writeRefusedPicks } from "./attentionList.ts";
import { removeGoneLines } from "./takeWork.ts";
import { getPoolFolder, getQueuePath, readJobs, readLines, writeJobs, writeLines, type Job, type NamePicks } from "./workFiles.ts";

function findJob(jobs: Job[], walkName: string): Job | undefined {
    for (const job of jobs) {
        if (job.walkName === walkName)
            return job;
    }
    return undefined;
}

function getLockedPath(repoFolder: string): string {
    return join(getPoolFolder(repoFolder), "jobs.json");
}

function readJobOfWalk(repoFolder: string, walkName: string): Job | undefined {
    createTeamFileLock(getLockedPath(repoFolder));
    const jobs = readJobs(repoFolder);
    removeTeamFileLock(getLockedPath(repoFolder));
    return findJob(jobs, walkName);
}

// function getFailureReason(job: Job, functionPicksText: string, filePicksText: string, jobFailureReason: string): string {
function getFailureReason(jobFailureReason: string): string {
    if (jobFailureReason !== "none")
        return jobFailureReason.split("\nTest output:\n")[0].split(/\r?\n/).join(" ");
    // const pickCount = readPicksFromText(functionPicksText).length + readPicksFromText(filePicksText).length;
    // // const isNameJob = job.workType === WorkType.FileName || job.workType === WorkType.FunctionName;
    // // if (isNameJob)
    // if (isNameJob(job))
    //     return "none";
    // if (pickCount > 0)
    //     return `picks from a ${job.workType} job`;
    return "none";
}

// The picks are not read: a bad pick text must not fail a job that takes none.
function printLeftOutPicks(job: Job, picksTexts: string[]): void {
    for (const picksText of picksTexts) {
        const hasPicks = !["", "[]"].includes(picksText.trim());
        if (hasPicks)
            console.log(`Picks left out, a ${job.workType} job takes none: ${picksText}`);
    }
}

function writeResult(repoFolder: string, job: Job, outcome: Record<string, unknown>): void {
    const resultsFolder = join(getPoolFolder(repoFolder), "results");
    mkdirSync(resultsFolder, { recursive: true });
    const result = { walkName: job.walkName, workType: job.workType, filePath: job.filePath, ...outcome };
    writeFileSync(join(resultsFolder, `${job.walkName}.json`), JSON.stringify(result));
}

function writeFailure(repoFolder: string, job: Job, failureReason: string): void {
    // addAttentionLines(repoFolder, job.lines, failureReason);
    addAttentionLines(repoFolder, job.lines, failureReason, job.workType);
    writeResult(repoFolder, job, { failureReason });
}

// The caller holds the pool lock.
function removeQueuedLinesOfMissingFiles(repoFolder: string): void {
    for (const workType of Object.values(WorkType)) {
        const queuePath = getQueuePath(repoFolder, workType);
        const keptLines: string[] = [];
        for (const line of readLines(queuePath)) {
            if (existsSync(getDebtFile(line)))
                keptLines.push(line);
        }
        writeLines(queuePath, keptLines);
    }
}

function existsEveryPath(paths: string[]): boolean {
    for (const path of paths) {
        if (!existsSync(path))
            return false;
    }
    return true;
}

// A long file job moves code. A queued line of a changed held file can be stale.
// The next scan lists that debt again. Only sortDebt adds lines.
// The caller holds the pool lock.
// function removeQueuedLinesOfChangedFiles(repoFolder: string, sentAtSeconds: number): void {
function removeQueuedLinesOfChangedFiles(repoFolder: string, job: Job): void {
    for (const workType of Object.values(WorkType)) {
        const queuePath = getQueuePath(repoFolder, workType);
        writeLines(queuePath, listUnchangedQueueLines(queuePath, job));
    }
}

function listUnchangedQueueLines(queuePath: string, job: Job): string[] {
    const sentAtMilliseconds = job.sentAtSeconds * 1000;
    const keptLines: string[] = [];
    for (const line of readLines(queuePath)) {
        const filePath = getDebtFile(line);
        const stats = statSync(filePath, { throwIfNoEntry: false });
        // const isUnchanged = stats !== undefined && stats.mtimeMs < sentAtSeconds * 1000;
        if (stats === undefined)
            continue;
        const isHeld = job.heldPaths.includes(filePath);
        if (isHeld && stats.mtimeMs >= sentAtMilliseconds)
            continue;
        keptLines.push(line);
    }
    return keptLines;
}

function setJobReleased(repoFolder: string, walkName: string): void {
    createTeamFileLock(getLockedPath(repoFolder));
    const jobs = readJobs(repoFolder);
    const job = findJob(jobs, walkName) as Job;
    job.isReleased = true;
    writeJobs(repoFolder, jobs);
    if (!existsEveryPath(job.heldPaths))
        removeQueuedLinesOfMissingFiles(repoFolder);
    if (job.workType === WorkType.LongFile)
        // removeQueuedLinesOfChangedFiles(repoFolder, job.sentAtSeconds);
        removeQueuedLinesOfChangedFiles(repoFolder, job);
    removeTeamFileLock(getLockedPath(repoFolder));
}

function isNameJob(job: Job): boolean {
    return [WorkType.FileName, WorkType.SameFunctionName, WorkType.FunctionName].includes(job.workType);
}

function existsOtherOpenJobOfType(jobs: Job[], job: Job): boolean {
    for (const other of jobs) {
        const isOtherOfType = other.walkName !== job.walkName && other.workType === job.workType;
        if (isOtherOfType && !other.isReleased)
            return true;
    }
    return false;
}

// A job sent again can release two times.
// Open with picks: its apply runs. Released with no picks: the apply is done.
function isRepeatedRelease(job: Job): boolean {
    const hasPicks = job.namePicks !== undefined;
    return job.isReleased !== hasPicks;
}

// Stores the picks and tells if this job is the last of its group.
// One lock hold, so exactly one release is the last.
// The last job stays open until its apply ends.
export function storeNamePicks(repoFolder: string, walkName: string, namePicks: NamePicks): boolean {
    // a gone line must not count as queued, or no job is the last job
    removeGoneLines(repoFolder, (findJob(readJobs(repoFolder), walkName) as Job).workType);
    createTeamFileLock(getLockedPath(repoFolder));
    const jobs = readJobs(repoFolder);
    const job = findJob(jobs, walkName) as Job;
    job.namePicks = namePicks;
    const hasQueuedLines = readLines(getQueuePath(repoFolder, job.workType)).length > 0;
    const isLastJob = !existsOtherOpenJobOfType(jobs, job) && !hasQueuedLines;
    job.isReleased = !isLastJob;
    writeJobs(repoFolder, jobs);
    removeTeamFileLock(getLockedPath(repoFolder));
    return isLastJob;
}

function addRefusedLine(refusedByFile: Record<string, string[]>, filePath: string, refusedLine: string): void {
    refusedByFile[filePath] ??= [];
    refusedByFile[filePath].push(refusedLine);
}

// The next job of a file reads these lines. A file of this apply loses its old lines.
function storeRefusedPicks(repoFolder: string, picks: NamePicks, functionRefusals: RefusedFunctionNamePick[], fileRefusals: RefusedFileNamePick[]): void {
    const refusedByFile = readRefusedPicks(repoFolder);
    for (const pick of [...picks.functionPicks, ...picks.filePicks])
        delete refusedByFile[resolve(repoFolder, pick.path)];
    for (const refused of functionRefusals)
        addRefusedLine(refusedByFile, resolve(repoFolder, refused.path), `${refused.oldName} -> ${refused.newName}: ${refused.refusal}`);
    for (const refused of fileRefusals)
        addRefusedLine(refusedByFile, resolve(repoFolder, refused.path), `${refused.newStem}: ${refused.refusal}`);
    writeRefusedPicks(repoFolder, refusedByFile);
}

function writeByHandQueue(repoFolder: string, jobs: Job[], fileRefusals: RefusedFileNamePick[]): void {
    const refusedPaths = new Set<string>();
    for (const refused of fileRefusals)
        refusedPaths.add(resolve(repoFolder, refused.path));
    const lines: string[] = [];
    for (const job of jobs) {
        const isRefusedNameJob = job.workType === WorkType.FileName && refusedPaths.has(job.filePath);
        if (isRefusedNameJob)
            lines.push(...job.lines);
    }
    writeLines(getQueuePath(repoFolder, WorkType.FileNameByHand), lines);
}

function collectStoredPicks(jobs: Job[], workType: WorkType): NamePicks {
    const picks: NamePicks = { functionPicks: [], filePicks: [] };
    for (const job of jobs) {
        const hasNoPicksOfType = job.workType !== workType || job.namePicks === undefined;
        if (hasNoPicksOfType)
            continue;
        picks.functionPicks.push(...job.namePicks!.functionPicks);
        picks.filePicks.push(...job.namePicks!.filePicks);
    }
    return picks;
}

// Runs without the pool lock: a rename can take longer than the 30 s lock takeover.
function applyStoredPicks(repoFolder: string, workType: WorkType): Record<string, unknown> {
    createTeamFileLock(getLockedPath(repoFolder));
    const jobs = readJobs(repoFolder);
    removeTeamFileLock(getLockedPath(repoFolder));
    const picks = collectStoredPicks(jobs, workType);
    // return applyNamePicks(repoFolder, JSON.stringify(picks.functionPicks), JSON.stringify(picks.filePicks));
    const result = applyNamePicks(repoFolder, JSON.stringify(picks.functionPicks), JSON.stringify(picks.filePicks));
    const fileRefusals = result.refusedFileNamePicks as RefusedFileNamePick[];
    storeRefusedPicks(repoFolder, picks, result.refusedFunctionPicks as RefusedFunctionNamePick[], fileRefusals);
    if (workType === WorkType.FileName)
        writeByHandQueue(repoFolder, jobs, fileRefusals);
    return result;
}

function setGroupApplied(repoFolder: string, walkName: string): void {
    createTeamFileLock(getLockedPath(repoFolder));
    const jobs = readJobs(repoFolder);
    const lastJob = findJob(jobs, walkName) as Job;
    for (const job of jobs) {
        if (job.workType === lastJob.workType)
            job.namePicks = undefined;
    }
    lastJob.isReleased = true;
    writeJobs(repoFolder, jobs);
    removeQueuedLinesOfMissingFiles(repoFolder);
    removeTeamFileLock(getLockedPath(repoFolder));
}

function closeNameJob(repoFolder: string, job: Job, functionPicksText: string, filePicksText: string, failureReason: string): void {
    if (isRepeatedRelease(job))
        return;
    const hasFailed = failureReason !== "none";
    if (hasFailed)
        writeFailure(repoFolder, job, failureReason);
    const namePicks = readJobPicks(functionPicksText, filePicksText, hasFailed);
    const isLastOfGroup = storeNamePicks(repoFolder, job.walkName, namePicks);
    if (isLastOfGroup)
        applyGroupPicks(repoFolder, job, failureReason);
    else if (!hasFailed)
        writeResult(repoFolder, job, { namePicksResult: "stored" });
}

// A failed job gives no pick.
function readJobPicks(functionPicksText: string, filePicksText: string, hasFailed: boolean): NamePicks {
    if (hasFailed)
        return { functionPicks: [], filePicks: [] };
    return { functionPicks: readFunctionPicks(functionPicksText), filePicks: readFilePicks(filePicksText) };
}

// The places of the twins of one debt line, or nothing when the function has its own name now.
function formatSharedName(repoFolder: string, filePath: string, name: string): string | undefined {
    // a file without the name needs no slow lister call
    if (!readTextIfPresent(filePath)?.includes(name))
        return undefined;
    const definitions = listTwinDefinitions(filePath, name);
    const places: string[] = [];
    let isStillInFile = false;
    for (const definition of definitions) {
        if (definition.file === filePath)
            isStillInFile = true;
        places.push(`${relative(repoFolder, definition.file)}:${definition.line}`);
    }
    if (!isStillInFile || definitions.length < 2)
        return undefined;
    return `still has the name \`${name}\`: ${places.join(" and ")}`;
}

// The list keeps one entry for each file and type: it names all shared names.
function addSharedNamesToAttention(repoFolder: string): void {
    for (const job of readJobs(repoFolder)) {
        const isApplied = job.workType === WorkType.SameFunctionName && job.namePicks !== undefined;
        if (!isApplied)
            continue;
        const reasons: string[] = [];
        for (const name of listTwinNames(job.lines)) {
            const reason = formatSharedName(repoFolder, job.filePath, name);
            if (reason !== undefined)
                reasons.push(reason);
        }
        if (reasons.length > 0)
            addAttentionLines(repoFolder, job.lines, reasons.join("; "), job.workType);
    }
}

function applyGroupPicks(repoFolder: string, job: Job, failureReason: string): void {
    const namePicksResult = applyStoredPicks(repoFolder, job.workType);
    if (failureReason !== "none")
        writeResult(repoFolder, job, { failureReason, namePicksResult });
    else
        writeResult(repoFolder, job, { namePicksResult });
    addRenameLeftovers(repoFolder, namePicksResult.functionLeftoverLines as string[]);
    addFreedLeftovers(repoFolder);
    addSharedNamesToAttention(repoFolder);
    setGroupApplied(repoFolder, job.walkName);
}

// A line with no old name has nothing to repair by line, so a person reads it.
export function addRenameLeftovers(repoFolder: string, leftoverLines: string[]): void {
    const oldNameLines: string[] = [];
    const otherLines: string[] = [];
    for (const line of leftoverLines) {
        const hasOldName = line.includes(": The old name `");
        if (hasOldName)
            oldNameLines.push(line);
        else
            otherLines.push(line);
    }
    addLeftoverQueueLines(repoFolder, oldNameLines);
    for (const line of otherLines)
        addAttentionLines(repoFolder, [line], line.slice(line.indexOf(": ") + 2), WorkType.RenameLeftover);
}

// A later rename or removal can free the old name. The file is read again, so all its lines go to the queue.
export function addFreedLeftovers(repoFolder: string): void {
    for (const entry of readAttentionEntries(repoFolder)) {
        const twin = parseTwinEntry(entry);
        if (twin === undefined)
            continue;
        if (isStillHeld(repoFolder, twin))
            continue;
        if (isMissingFromQueue(repoFolder, twin))
            addLeftoverQueueLines(repoFolder, listFreedLines(twin.filePath, twin.oldName, twin.newName));
        removeAttentionEntries(repoFolder, [entry]);
    }
}

interface TwinEntry { filePath: string; oldName: string; newName: string }

function isStillHeld(repoFolder: string, twin: TwinEntry): boolean {
    if (!existsSync(twin.filePath))
        return false;
    // a file that lost the old name has nothing to wait for
    const fileLines = listFreedLines(twin.filePath, twin.oldName, twin.newName);
    if (fileLines.length === 0)
        return false;
    return isOldNameStillDefined(repoFolder, { path: twin.filePath, oldName: twin.oldName });
}

function isMissingFromQueue(repoFolder: string, twin: TwinEntry): boolean {
    if (!existsSync(twin.filePath))
        return false;
    return !isQueued(repoFolder, twin);
}

// The entry of a line that waits for a person because another function had the old name.
function parseTwinEntry(entry: string): TwinEntry | undefined {
    const [filePath, workType, reason] = entry.split("\t");
    const twin = reason.match(/^Another function still has the old name `([^`]+)` \(new: `([^`]+)`\)/);
    const isOtherEntry = workType !== WorkType.RenameLeftover || twin === null;
    if (isOtherEntry)
        return undefined;
    return { filePath, oldName: twin[1], newName: twin[2] };
}

// the new name is part of the match: two functions can have had the same old name
function isQueued(repoFolder: string, twin: TwinEntry): boolean {
    for (const line of readLines(getQueuePath(repoFolder, WorkType.RenameLeftover))) {
        const isSameName = line.startsWith(`${twin.filePath}: The old name \`${twin.oldName}\` is now \`${twin.newName}\``);
        if (isSameName)
            return true;
    }
    return false;
}

function listFreedLines(filePath: string, oldName: string, newName: string): string[] {
    const [fileRoot] = readGitLines(dirname(filePath), ["rev-parse", "--show-toplevel"]);
    const shownPath = relative(realpathSync.native(fileRoot), realpathSync.native(filePath));
    const sourcePattern = isPythonFile(filePath) ? /\.py$/ : undefined;
    const lines: string[] = [];
    for (const line of listOldNameLines(fileRoot, oldName, sourcePattern)) {
        const place = line.match(/^leftover: (.+?):(\d+): (.*)$/)!;
        const isOfFile = place[1] === shownPath;
        if (isOfFile)
            lines.push(`${filePath}: The old name \`${oldName}\` is now \`${newName}\`. Line ${place[2]}: ${place[3]}`);
    }
    return lines;
}

// A set drops a line that two renames list in the same words.
function addLeftoverQueueLines(repoFolder: string, lines: string[]): void {
    createTeamFileLock(getLockedPath(repoFolder));
    const queuePath = getQueuePath(repoFolder, WorkType.RenameLeftover);
    writeLines(queuePath, [...new Set([...readLines(queuePath), ...lines])]);
    removeTeamFileLock(getLockedPath(repoFolder));
}

// a context swap renames the job's chat, and the pool closes that chat
function storeReleasingChatName(repoFolder: string, walkName: string): void {
    const counterName = process.env.CLAUDE_TMUX_NAME;
    const chatNumber = process.env.CLAUDE_TMUX_CHAT_NUMBER;
    const isHelperChat = counterName !== undefined && counterName.endsWith(" helper");
    if (!isHelperChat)
        return;
    createTeamFileLock(getLockedPath(repoFolder));
    const jobs = readJobs(repoFolder);
    const job = findJob(jobs, walkName) as Job;
    job.chatName = buildSingleChatName(counterName, Number(chatNumber));
    writeJobs(repoFolder, jobs);
    removeTeamFileLock(getLockedPath(repoFolder));
}

function validateReleaseArgs(walkName: string, releaseArgs: string[]): void {
    if (releaseArgs.length < 3)
        throw new Error(`The job of the walk ${walkName} needs <functionNamePicks> <fileNamePicks> <jobFailureReason>`);
}

export function closeJob(repoFolder: string, walkName: string, releaseArgs: string[]): void {
    const job = readJobOfWalk(repoFolder, walkName);
    if (job === undefined)
        return;
    validateReleaseArgs(walkName, releaseArgs);
    storeReleasingChatName(repoFolder, walkName);
    const [functionPicksText, filePicksText, jobFailureReason] = releaseArgs;
    // const failureReason = getFailureReason(job, functionPicksText, filePicksText, jobFailureReason);
    const failureReason = getFailureReason(jobFailureReason);
    if (isNameJob(job)) {
        closeNameJob(repoFolder, job, functionPicksText, filePicksText, failureReason);
        return;
    }
    writeJobResult(repoFolder, job, functionPicksText, filePicksText, failureReason);
    setJobReleased(repoFolder, walkName);
}

function writeJobResult(repoFolder: string, job: Job, functionPicksText: string, filePicksText: string, failureReason: string): void {
    if (failureReason === "none") {
        printLeftOutPicks(job, [functionPicksText, filePicksText]);
        // writeResult(repoFolder, job, { namePicksResult: applyNamePicks(repoFolder, functionPicksText, filePicksText) });
        writeResult(repoFolder, job, { namePicksResult: applyNamePicks(repoFolder, "[]", "[]") });
    }
    else
        writeFailure(repoFolder, job, failureReason);
}

function main(): void {
    const [repoFolder, walkName, ...releaseArgs] = process.argv.slice(2);
    if (walkName === undefined)
        throw new Error("Usage: bun releaseWork.ts <repoFolder> <walkName> [<functionNamePicks> <fileNamePicks> <jobFailureReason>]");
    closeJob(repoFolder, walkName, releaseArgs);
}

if (import.meta.main)
    main();
