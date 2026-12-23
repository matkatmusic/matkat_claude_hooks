#!/usr/bin/env bun
// Usage: bun helperPool.ts <assert|idle|work|start|busy|wait> <repoFolder> <sessionName> [helperCount|walkPath|seconds|workType] [workType]
// work takes <workType> as the 4th word. start and wait take it as the 5th.
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { waitForIdleChat } from "../../claude-tmux/shared/chatPane.ts";
import { sendTextToChat } from "../../claude-tmux/shared/chatSend.ts";
import { createTeamFileLock, removeTeamFileLock } from "../../shared/fileLock.ts";
import { readWalkEnd } from "../../skills/clear-debt-ratchet/debtRunFiles.ts";
import { readDialogWaitSeconds } from "../../skills/clear-debt-ratchet/debtSessionSteps.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { formatShellWord } from "../formatShellWord.ts";
import { appendPastedTextToWalkerLog, PasteKind } from "../walkerLog.ts";
import { readSessionStateDirectory } from "../walkRunFileList.ts";
import { existsHelperSwapRecord, listFreeHelperPanes, listHelperPanes, type HelperPane } from "./helperPanes.ts";
import type { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { popNextWork, selectNextWork } from "./takeWork.ts";
import { getPoolFolder, readJobs, writeJobs, type Job } from "./workFiles.ts";

function getRunPath(repoFolder: string, walkName: string): string {
    return join(repoFolder, ".claude_hooks", "diagramWalker", `${walkName}-run.json`);
}

// a job that was just sent has no run file yet
function isWalkOfJobEnded(repoFolder: string, job: Job): boolean {
    const runPath = getRunPath(repoFolder, job.walkName);
    if (!existsSync(runPath))
        return false;
    return readWalkEnd(runPath).isEnded;
}

function markEndedJobsReleased(repoFolder: string): void {
    const lockedPath = join(getPoolFolder(repoFolder), "jobs.json");
    createTeamFileLock(lockedPath);
    const jobs = readJobs(repoFolder);
    for (const job of jobs) {
        if (isWalkOfJobEnded(repoFolder, job))
            job.isReleased = true;
    }
    writeJobs(repoFolder, jobs);
    removeTeamFileLock(lockedPath);
}

function listOpenJobs(repoFolder: string): Job[] {
    const openJobs: Job[] = [];
    for (const job of readJobs(repoFolder)) {
        if (!job.isReleased)
            openJobs.push(job);
    }
    return openJobs;
}

// function listOpenWalkNames(repoFolder: string): string[] {
//     const walkNames: string[] = [];
//     for (const job of listOpenJobs(repoFolder))
//         walkNames.push(job.walkName);
//     return walkNames;
// }

function listFreePanes(repoFolder: string, sessionName: string): HelperPane[] {
    return listFreeHelperPanes(listHelperPanes(sessionName), listOpenJobs(repoFolder));
}

function isHelperSwapping(sessionName: string): boolean {
    return existsHelperSwapRecord(sessionName, readSessionStateDirectory());
}

function buildStartText(repoFolder: string, walkPath: string, walkName: string): string {
    const walkerPath = join(import.meta.dirname, "..", "walkDiagram.ts");
    const walkerWords = ["bun", `--cwd=${repoFolder}`, walkerPath, "start", walkPath, walkName, `repoFolder=${repoFolder}`, `walkName=${walkName}`];
    const shellWords: string[] = [];
    for (const walkerWord of walkerWords)
        shellWords.push(formatShellWord(walkerWord));
    const lastLine = "Do not ask the user. When you cannot decide, end the job with a reason.";
    return ["Run this command:", shellWords.join(" "), "Then do what the walker prints.", lastLine].join("\n");
}

function sendStartCommand(repoFolder: string, helperPane: HelperPane, walkArgument: string, walkName: string, pasteKind: PasteKind): void {
    const walkPath = resolve(import.meta.dirname, "../diagrams/debtRatchet", walkArgument);
    const text = buildStartText(repoFolder, walkPath, walkName);
    waitForIdleChat(helperPane.pane, helperPane.chatName, readDialogWaitSeconds());
    // Withdrawn by user ruling: no /clear before a job.
    // sendTextToChat(helperPane.pane, helperPane.chatName, "/clear", readDialogWaitSeconds());
    // waitForIdleChat(helperPane.pane, helperPane.chatName, readDialogWaitSeconds());
    // logged before the send, so a send that fails still shows its text
    appendPastedTextToWalkerLog(repoFolder, walkName, pasteKind, helperPane.chatName, text);
    sendTextToChat(helperPane.pane, helperPane.chatName, text, readDialogWaitSeconds());
}

function assertHelperCount(sessionName: string, helperCount: number): void {
    const helperPanes = listHelperPanes(sessionName);
    if (helperPanes.length < helperCount)
        throw new Error(`The session ${sessionName} has ${helperPanes.length} helper panes: the pool needs ${helperCount}`);
    for (const helperPane of helperPanes)
        console.log(helperPane.chatName);
}

function launchJob(repoFolder: string, sessionName: string, walkArgument: string, workType: WorkType): void {
    const [helperPane] = listFreePanes(repoFolder, sessionName);
    if (helperPane === undefined)
        throw new Error(`The session ${sessionName} has no free helper pane`);
    const walkName = `${sessionName}-job-${Date.now()}`;
    const job = popNextWork(repoFolder, walkName, helperPane.chatName, workType);
    if (job === undefined)
        throw new Error(`The pool of ${repoFolder} has no work to start`);
    sendStartCommand(repoFolder, helperPane, walkArgument, walkName, PasteKind.First);
    console.log(`${walkName} ${helperPane.chatName}`);
}

// A job with no run file 300 s after its send did not reach its chat.
function findLostJob(repoFolder: string): Job | undefined {
    for (const job of listOpenJobs(repoFolder)) {
        const isSendOld = Date.now() / 1000 - job.sentAtSeconds >= 300;
        const hasRunFile = existsSync(getRunPath(repoFolder, job.walkName));
        if (isSendOld && !hasRunFile)
            return job;
    }
    return undefined;
}

function storeResentJob(repoFolder: string, walkName: string, chatName: string): void {
    const lockedPath = join(getPoolFolder(repoFolder), "jobs.json");
    createTeamFileLock(lockedPath);
    const jobs = readJobs(repoFolder);
    for (const job of jobs) {
        if (job.walkName === walkName) {
            job.chatName = chatName;
            job.sentAtSeconds = Math.floor(Date.now() / 1000);
        }
    }
    writeJobs(repoFolder, jobs);
    removeTeamFileLock(lockedPath);
}

// ponytail: one resend for each poll; the next poll takes the next lost job
function sendLostJobAgain(repoFolder: string, freePanes: HelperPane[]): void {
    const lostJob = findLostJob(repoFolder);
    const [helperPane] = freePanes;
    const canResend = lostJob !== undefined && helperPane !== undefined;
    if (!canResend)
        return;
    storeResentJob(repoFolder, lostJob.walkName, helperPane.chatName);
    // ponytail: a job holds no walk path; the pool has only this one helper walk
    sendStartCommand(repoFolder, helperPane, "helperWorkLoop.mmd", lostJob.walkName, PasteKind.Resend);
}

// function isAnyJobDone(startWalkNames: string[], openWalkNames: string[]): boolean {
//     if (openWalkNames.length === 0)
//         return true;
//     for (const walkName of startWalkNames) {
//         if (!openWalkNames.includes(walkName))
//             return true;
//     }
//     return false;
// }

// With no open job and no work, the pool must end.
function isWorkReadyOrPoolDone(repoFolder: string, workType: WorkType): boolean {
    if (listOpenJobs(repoFolder).length === 0)
        return true;
    return selectNextWork(repoFolder, workType) !== undefined;
}

// function isPoolReady(repoFolder: string, sessionName: string, startWalkNames: string[]): boolean {
function isPoolReady(repoFolder: string, sessionName: string, workType: WorkType): boolean {
    markEndedJobsReleased(repoFolder);
    // const hasDoneJob = isAnyJobDone(startWalkNames, listOpenWalkNames(repoFolder));
    // if (!hasDoneJob)
    //     return false;
    if (isHelperSwapping(sessionName))
        return false;
    if (listFreePanes(repoFolder, sessionName).length === 0)
        return false;
    return isWorkReadyOrPoolDone(repoFolder, workType);
}

function buildTimeLimitMessage(repoFolder: string, waitSeconds: number): string {
    const openNames: string[] = [];
    for (const job of listOpenJobs(repoFolder))
        openNames.push(`${job.walkName} ${job.chatName}`);
    return `No job ended after ${waitSeconds} s. Open jobs: ${openNames.join(", ")}`;
}

function waitForJobEnd(repoFolder: string, sessionName: string, waitSeconds: number, workType: WorkType): void {
    // // read before any release, so a job that ended just now still counts
    // const startWalkNames = listOpenWalkNames(repoFolder);
    const waitStartedAt = Date.now();
    // let isReady = isPoolReady(repoFolder, sessionName, startWalkNames);
    let isReady = isPoolReady(repoFolder, sessionName, workType);
    while (!isReady) {
        sendLostJobAgain(repoFolder, listFreePanes(repoFolder, sessionName));
        if ((Date.now() - waitStartedAt) / 1000 >= waitSeconds)
            throw new Error(buildTimeLimitMessage(repoFolder, waitSeconds));
        // tmux_lib.sleep(5);
        tmux_lib.sleep(1);
        // isReady = isPoolReady(repoFolder, sessionName, startWalkNames);
        isReady = isPoolReady(repoFolder, sessionName, workType);
    }
}

function isAnswerNone(subcommand: string, repoFolder: string, sessionName: string, argument: string): boolean {
    if (subcommand === "work")
        return selectNextWork(repoFolder, argument as WorkType) === undefined;
    if (subcommand === "busy")
        return listOpenJobs(repoFolder).length === 0;
    if (subcommand !== "idle")
        throw new Error(`Unknown subcommand ${subcommand}. Use assert, idle, work, start, busy or wait.`);
    if (isHelperSwapping(sessionName))
        return true;
    return listFreePanes(repoFolder, sessionName).length === 0;
}

function main(): void {
    const [subcommand, repoFolder, sessionName, argument, typeArgument] = process.argv.slice(2);
    if (subcommand === "assert")
        return assertHelperCount(sessionName, Number(argument));
    if (subcommand === "wait")
        return waitForJobEnd(repoFolder, sessionName, Number(argument), typeArgument as WorkType);
    markEndedJobsReleased(repoFolder);
    if (subcommand === "start")
        return launchJob(repoFolder, sessionName, argument, typeArgument as WorkType);
    if (isAnswerNone(subcommand, repoFolder, sessionName, argument))
        console.log("none");
}

if (import.meta.main)
    main();
