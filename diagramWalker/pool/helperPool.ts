#!/usr/bin/env bun
// Usage: bun helperPool.ts <assert|idle|work|start|busy|wait> <repoFolder> <sessionName> [helperCount|walkPath|seconds|workType] [workType]
// work takes <workType> as the 4th word. start and wait take it as the 5th.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { launchHelperChat } from "../../claude-tmux/individualSession/tmuxHelper.ts";
import { waitForChatReady, waitForIdleChat } from "../../claude-tmux/shared/chatPane.ts";
import { sendTextToChat } from "../../claude-tmux/shared/chatSend.ts";
import { createTeamFileLock, removeTeamFileLock } from "../../shared/fileLock.ts";
import { readWalkEnd } from "../../skills/clear-debt-ratchet/debtRunFiles.ts";
import { readDialogWaitSeconds } from "../../skills/clear-debt-ratchet/debtSessionSteps.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { formatShellWord } from "../formatShellWord.ts";
import { appendPastedTextToWalkerLog, getWalkerLogPath, PasteKind } from "../walkerLog.ts";
import { readSessionStateDirectory } from "../walkRunFileList.ts";
// import { clearContextPercent, existsHelperSwapRecord,ExitState, isExitStateOlderThan, listFreeHelperPanes, listHelperPanes, setExitState, setJobWalkName, setReleasedAt, type HelperPane } from "./helperPanes.ts";
import { clearContextPercent, existsHelperSwapRecord, ExitState, listFreeHelperPanes, listHelperPanes, setJobWalkName, type HelperPane } from "./helperPanes.ts";
import type { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { popNextWork, removeGoneLines, selectNextWork } from "./takeWork.ts";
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

function getHelperLimitPath(repoFolder: string): string {
    return join(getPoolFolder(repoFolder), "helper-limit");
}

function containsJobOfChat(jobs: Job[], chatName: string): boolean {
    for (const job of jobs) {
        if (job.chatName === chatName)
            return true;
    }
    return false;
}

// // a helper chat does one job: after it, the chat closes
// function isChatDone(repoFolder: string, chatName: string): boolean {
// The idle-state exit hook swaps a chat with a large context. The pool sends no /exit: the session close ends the chats.
/* The pool's context value and /exit code is off.
// a chat whose context is under this percent gets the next job
function getReusePercentLimit(): number {
    return 15;
}

// a chat with a job walk on its pane and no job entry had a job: sortDebt empties jobs.json
function isChatReleased(repoFolder: string, helperPane: HelperPane): boolean {
    const hasOpenJob = containsJobOfChat(listOpenJobs(repoFolder), helperPane.chatName);
    if (hasOpenJob)
        return false;
    const hasJobEntry = containsJobOfChat(readJobs(repoFolder), helperPane.chatName);
    if (hasJobEntry)
        return true;
    return helperPane.jobWalkName !== undefined;
}

// the context value did not come in time, so the chat closes
function isWaitForValueOver(helperPane: HelperPane): boolean {
    if (helperPane.releasedAtSeconds === undefined)
        return false;
    return Date.now() / 1000 - helperPane.releasedAtSeconds >= 300;
}

// a released chat with a large context closes
function isChatDone(repoFolder: string, helperPane: HelperPane): boolean {
    if (helperPane.contextPercent === undefined)
        // return false;
        return isWaitForValueOver(helperPane) && isChatReleased(repoFolder, helperPane);
    if (helperPane.contextPercent < getReusePercentLimit())
        return false;
    return isChatReleased(repoFolder, helperPane);
}

// a released chat with no value gets no job and no /exit until the value comes
function isChatUndecided(repoFolder: string, helperPane: HelperPane): boolean {
    if (helperPane.exitState !== undefined)
        return false;
    if (helperPane.contextPercent !== undefined)
        return false;
    if (isWaitForValueOver(helperPane))
        return false;
    return isChatReleased(repoFolder, helperPane);
}
*/

// used chats come first, so the ready chat stays ready
function listFreePanes(repoFolder: string, sessionName: string): HelperPane[] {
    const usedPanes: HelperPane[] = [];
    const readyPanes: HelperPane[] = [];
    for (const helperPane of listHelperPanes(sessionName)) {
        // if (isChatDone(repoFolder, helperPane))
        //     continue;
        // if (isChatUndecided(repoFolder, helperPane))
        //     continue;
        // if (helperPane.contextPercent === undefined)
        if (isReadyChat(repoFolder, helperPane))
            readyPanes.push(helperPane);
        else
            usedPanes.push(helperPane);
    }
    return listFreeHelperPanes([...usedPanes, ...readyPanes], listOpenJobs(repoFolder));
}

// a chat with no open job holds no place, at any context value
function isReusableChat(repoFolder: string, helperPane: HelperPane): boolean {
    if (helperPane.exitState !== undefined)
        return false;
    // if (helperPane.contextPercent === undefined)
    //     return false;
    // const isContextLarge = helperPane.contextPercent >= getReusePercentLimit();
    // if (isContextLarge)
    //     return false;
    return !containsJobOfChat(listOpenJobs(repoFolder), helperPane.chatName);
}

// the ready chat had no job yet
function isReadyChat(repoFolder: string, helperPane: HelperPane): boolean {
    if (helperPane.exitState !== undefined)
        return false;
    if (helperPane.jobWalkName !== undefined)
        return false;
    return !containsJobOfChat(readJobs(repoFolder), helperPane.chatName);
}

function containsReadyChat(repoFolder: string, sessionName: string): boolean {
    for (const helperPane of listHelperPanes(sessionName)) {
        if (isReadyChat(repoFolder, helperPane))
            return true;
    }
    return false;
}

// a chat holds a place from its first job until /exit is in it
function isHelperStartAllowed(repoFolder: string, sessionName: string): boolean {
    let heldPlaces = 0;
    for (const helperPane of listHelperPanes(sessionName)) {
        // if (helperPane.exitState !== ExitState.Sent)
        const holdsPlace = helperPane.exitState !== ExitState.Sent && !isReadyChat(repoFolder, helperPane);
        if (isReusableChat(repoFolder, helperPane))
            continue;
        if (holdsPlace)
            heldPlaces += 1;
    }
    return heldPlaces < Number(readFileSync(getHelperLimitPath(repoFolder), "utf8"));
}

function isHelperPlaceFree(repoFolder: string, sessionName: string): boolean {
    // the ready chat is free also at a full limit
    // if (listFreePanes(repoFolder, sessionName).length > 0)
    //     return true;
    return isHelperStartAllowed(repoFolder, sessionName);
}

/* The pool's release wait and close list are off.
function containsReleasedJob(jobs: Job[]): boolean {
    for (const job of jobs) {
        if (job.isReleased)
            return true;
    }
    return false;
}

// false only while each job is open: then no chat is released and the panes need no read.
// An empty jobs.json is after sortDebt, and a released chat can still be open then.
function isPaneReadDue(repoFolder: string): boolean {
    const jobs = readJobs(repoFolder);
    if (jobs.length === 0)
        return true;
    return containsReleasedJob(jobs);
}

// the first poll that sees a release with no value starts the wait for the value
function markReleasedChats(repoFolder: string, sessionName: string): void {
    if (!isPaneReadDue(repoFolder))
        return;
    for (const helperPane of listHelperPanes(sessionName)) {
        if (helperPane.releasedAtSeconds !== undefined)
            continue;
        if (isChatUndecided(repoFolder, helperPane))
            setReleasedAt(helperPane.pane);
    }
}

// done chats that do not have /exit yet: the pool must not end before they get it
function listPanesToClose(repoFolder: string, sessionName: string): HelperPane[] {
    const panesToClose: HelperPane[] = [];
    // before the first release no chat is done, and the panes need no read
    // if (!containsReleasedJob(readJobs(repoFolder)))
    if (!isPaneReadDue(repoFolder))
        return panesToClose;
    for (const helperPane of listHelperPanes(sessionName)) {
        // const isExitDue = helperPane.exitState === undefined || helperPane.exitState === ExitState.Sending;
        // a chat in "sending" has its close program: a second one would send /exit again
        const isExitDue = helperPane.exitState === undefined;
        if (isExitDue) {
            // if (isChatDone(repoFolder, helperPane.chatName))
            if (isChatDone(repoFolder, helperPane))
                panesToClose.push(helperPane);
        }
    }
    return panesToClose;
}

function containsUndecidedChat(repoFolder: string, sessionName: string): boolean {
    // before the first release no chat is undecided, and the panes need no read
    // if (!containsReleasedJob(readJobs(repoFolder)))
    if (!isPaneReadDue(repoFolder))
        return false;
    for (const helperPane of listHelperPanes(sessionName)) {
        if (isChatUndecided(repoFolder, helperPane))
            return true;
    }
    return false;
}

// a reused chat has many jobs: the newest one is last
// function findWalkNameOfChat(repoFolder: string, chatName: string): string {
//     let newestWalkName: string | undefined = undefined;
function findWalkNameOfChat(repoFolder: string, helperPane: HelperPane): string {
    // after sortDebt the pane alone holds the walk name
    let newestWalkName = helperPane.jobWalkName;
    for (const job of readJobs(repoFolder)) {
        if (job.chatName === helperPane.chatName)
            // return job.walkName;
            newestWalkName = job.walkName;
    }
    if (newestWalkName === undefined)
        throw new Error(`No job of ${repoFolder} has the chat "${helperPane.chatName}"`);
    return newestWalkName;
}
*/

function findHelperPane(sessionName: string, chatName: string): HelperPane | undefined {
    for (const helperPane of listHelperPanes(sessionName)) {
        if (helperPane.chatName === chatName)
            return helperPane;
    }
    return undefined;
}

/* The pool's close programs are off.
function buildCloseCommand(mode: string, repoFolder: string, helperPane: HelperPane): string {
    const words = ["bun", join(import.meta.dirname, "closeHelperChat.ts"), mode, repoFolder, findWalkNameOfChat(repoFolder, helperPane), helperPane.pane, helperPane.chatName, "300"];
    const shellWords: string[] = [];
    for (const word of words)
        shellWords.push(formatShellWord(word));
    return shellWords.join(" ");
}

// A close program that died, or a /exit that did not reach its chat, would hold the place for ever.
function clearOldCloses(repoFolder: string, sessionName: string): void {
    // a close starts after a release, so before the first one the panes need no read
    // if (!containsReleasedJob(readJobs(repoFolder)))
    if (!isPaneReadDue(repoFolder))
        return;
    for (const helperPane of listHelperPanes(sessionName)) {
        const isUnfinished = helperPane.exitState === ExitState.Sending || helperPane.exitState === ExitState.SendFailed;
        if (!isUnfinished)
            continue;
        if (isExitStateOlderThan(helperPane.pane, 300))
            clearOldClose(repoFolder, helperPane);
    }
}

function clearOldClose(repoFolder: string, helperPane: HelperPane): void {
    setExitState(helperPane.pane, ExitState.Sent);
    const logLine = `"${helperPane.chatName}" stayed "${helperPane.exitState}" for 300 s. Its pane ${helperPane.pane} stays open and holds no helper place.`;
    appendFileSync(getWalkerLogPath(repoFolder), `${logLine}\n`);
}

// each close runs in the background: the chat takes a turn to write its handoff file
function closeDoneChats(repoFolder: string, sessionName: string): void {
    clearOldCloses(repoFolder, sessionName);
    markReleasedChats(repoFolder, sessionName);
    for (const helperPane of listPanesToClose(repoFolder, sessionName)) {
        // // a chat that still prints its last text gets /exit at a later poll
        // const isIdle = listFreeHelperPanes([helperPane], []).length === 1;
        // if (!isIdle)
        //     continue;
        setExitState(helperPane.pane, ExitState.Sending);
        if (helperPane.contextPercent === undefined)
            appendFileSync(getWalkerLogPath(repoFolder), `"${helperPane.chatName}" sent no context value for 300 s. The pool sends /exit.\n`);
        const sendCommand = buildCloseCommand("send", repoFolder, helperPane);
        const failedCommand = buildCloseCommand("sendFailed", repoFolder, helperPane);
        const logWord = formatShellWord(getWalkerLogPath(repoFolder));
        const shellLine = `{ ${sendCommand} || ${sendCommand} || ${sendCommand} || ${failedCommand}; } >> ${logWord} 2>&1`;
        tmux_lib.run(["tmux", "run-shell", "-b", shellLine], { capture_output: true, text: true, check: true });
    }
}
*/

// opens a chat the way /tmux-new-helper does
function openHelperPane(repoFolder: string, sessionName: string): HelperPane {
    const overseerPane = process.env.TMUX_PANE;
    if (overseerPane === undefined)
        throw new Error("The pool opens a helper chat beside its own pane: TMUX_PANE is not set");
    process.env.CLAUDE_TMUX_NAME = sessionName;
    const chatName = launchHelperChat(overseerPane, { cwd: repoFolder }, "", sessionName);
    const helperPane = findHelperPane(sessionName, chatName);
    if (helperPane === undefined)
        throw new Error(`The new helper chat "${chatName}" closed at its start`);
    waitForChatReady(helperPane.pane, helperPane.chatName);
    return helperPane;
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
    // the value of the last job must not decide about this job
    clearContextPercent(helperPane.pane);
    setJobWalkName(helperPane.pane, walkName);
    sendTextToChat(helperPane.pane, helperPane.chatName, text, readDialogWaitSeconds());
}

function assertHelperCount(sessionName: string, helperCount: number): void {
    const helperPanes = listHelperPanes(sessionName);
    // the pool opens chats as it needs them, so no count of panes is needed now
    // if (helperPanes.length < helperCount)
    //     throw new Error(`The session ${sessionName} has ${helperPanes.length} helper panes: the pool needs ${helperCount}`);
    for (const helperPane of helperPanes)
        console.log(helperPane.chatName);
}

function storeHelperLimit(repoFolder: string, helperCount: number): void {
    mkdirSync(getPoolFolder(repoFolder), { recursive: true });
    writeFileSync(getHelperLimitPath(repoFolder), String(helperCount));
}

// function openHelperPaneForWork(repoFolder: string, sessionName: string, workType: WorkType): HelperPane {
function assertJobCanStart(repoFolder: string, sessionName: string, workType: WorkType): void {
    if (isEveryPlaceStuck(repoFolder, sessionName))
        throw new Error(buildStuckPlacesMessage(sessionName));
    if (!isHelperStartAllowed(repoFolder, sessionName))
        throw new Error(`The session ${sessionName} has no free helper pane and no free helper place`);
    if (selectNextWork(repoFolder, workType) === undefined)
        throw new Error(`The pool of ${repoFolder} has no work to start`);
    // return openHelperPane(repoFolder, sessionName);
}

function launchJob(repoFolder: string, sessionName: string, walkArgument: string, workType: WorkType): void {
    // const helperPane = listFreePanes(repoFolder, sessionName)[0] ?? openHelperPaneForWork(repoFolder, sessionName, workType);
    assertJobCanStart(repoFolder, sessionName, workType);
    const helperPane = listFreePanes(repoFolder, sessionName)[0] ?? openHelperPane(repoFolder, sessionName);
    const walkName = `${sessionName}-job-${Date.now()}`;
    const job = popNextWork(repoFolder, walkName, helperPane.chatName, workType);
    if (job === undefined)
        throw new Error(`The pool of ${repoFolder} has no work to start`);
    sendStartCommand(repoFolder, helperPane, walkArgument, walkName, PasteKind.First);
    console.log(`${walkName} ${helperPane.chatName}`);
    // the ready chat for the next job
    const isNoChatFree = listFreePanes(repoFolder, sessionName).length === 0;
    if (isNoChatFree) {
        // a ready chat that is busy or has typed text is not free, but it still is the ready chat
        if (!containsReadyChat(repoFolder, sessionName))
            openHelperPane(repoFolder, sessionName);
    }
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
function sendLostJobAgain(repoFolder: string, sessionName: string): void {
    const lostJob = findLostJob(repoFolder);
    if (lostJob === undefined)
        return;
    let [helperPane] = listFreePanes(repoFolder, sessionName);
    if (helperPane === undefined) {
        if (!isHelperStartAllowed(repoFolder, sessionName))
            return;
        helperPane = openHelperPane(repoFolder, sessionName);
    }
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

function listUnreachedChatNames(sessionName: string): string[] {
    const chatNames: string[] = [];
    for (const helperPane of listHelperPanes(sessionName)) {
        if (helperPane.exitState === ExitState.SendFailed)
            chatNames.push(helperPane.chatName);
    }
    return chatNames;
}

function isEveryPlaceStuck(repoFolder: string, sessionName: string): boolean {
    const helperLimit = Number(readFileSync(getHelperLimitPath(repoFolder), "utf8"));
    return listUnreachedChatNames(sessionName).length >= helperLimit;
}

function buildStuckPlacesMessage(sessionName: string): string {
    return `A job waits and /exit did not reach: ${listUnreachedChatNames(sessionName).join(", ")}. They hold all helper places.`;
}

// such a chat never frees its place, so a wait with all places held by them cannot end by itself
function isRoundOverWithStuckChats(repoFolder: string, sessionName: string, workType: WorkType): boolean {
    if (!isEveryPlaceStuck(repoFolder, sessionName))
        return false;
    const chatNames = listUnreachedChatNames(sessionName);
    if (selectNextWork(repoFolder, workType) !== undefined)
        throw new Error(buildStuckPlacesMessage(sessionName));
    if (listOpenJobs(repoFolder).length > 0)
        return false;
    appendFileSync(getWalkerLogPath(repoFolder), `The round is over. /exit did not reach: ${chatNames.join(", ")}\n`);
    return true;
}

// function isPoolReady(repoFolder: string, sessionName: string, startWalkNames: string[]): boolean {
function isPoolReady(repoFolder: string, sessionName: string, workType: WorkType): boolean {
    markEndedJobsReleased(repoFolder);
    // const hasDoneJob = isAnyJobDone(startWalkNames, listOpenWalkNames(repoFolder));
    // if (!hasDoneJob)
    //     return false;
    // closeDoneChats(repoFolder, sessionName);
    if (isHelperSwapping(sessionName))
        return false;
    if (!isHelperPlaceFree(repoFolder, sessionName))
        // return false;
        return isRoundOverWithStuckChats(repoFolder, sessionName, workType);
    // // the pool is not done while a chat still needs its /exit
    // if (listOpenJobs(repoFolder).length === 0) {
    //     // const isCloseDue = listPanesToClose(repoFolder, sessionName).length > 0;
    //     const hasPaneToClose = listPanesToClose(repoFolder, sessionName).length > 0;
    //     const isCloseDue = hasPaneToClose || containsUndecidedChat(repoFolder, sessionName);
    //     if (isCloseDue)
    //         return selectNextWork(repoFolder, workType) !== undefined;
    // }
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
        sendLostJobAgain(repoFolder, sessionName);
        if ((Date.now() - waitStartedAt) / 1000 >= waitSeconds)
            throw new Error(buildTimeLimitMessage(repoFolder, waitSeconds));
        // tmux_lib.sleep(5);
        tmux_lib.sleep(1);
        // isReady = isPoolReady(repoFolder, sessionName, startWalkNames);
        isReady = isPoolReady(repoFolder, sessionName, workType);
    }
}

function isNoChatBusy(repoFolder: string): boolean {
    // if (listOpenJobs(repoFolder).length > 0)
    //     return false;
    // const hasPaneToClose = listPanesToClose(repoFolder, sessionName).length > 0;
    // if (hasPaneToClose)
    //     return false;
    // return !containsUndecidedChat(repoFolder, sessionName);
    return listOpenJobs(repoFolder).length === 0;
}

function isAnswerNone(subcommand: string, repoFolder: string, sessionName: string, argument: string): boolean {
    if (subcommand === "work") {
        removeGoneLines(repoFolder, argument as WorkType);
        return selectNextWork(repoFolder, argument as WorkType) === undefined;
    }
    if (subcommand === "busy")
        // return listOpenJobs(repoFolder).length === 0 && listPanesToClose(repoFolder, sessionName).length === 0;
        return isNoChatBusy(repoFolder);
    if (subcommand !== "idle")
        throw new Error(`Unknown subcommand ${subcommand}. Use assert, idle, work, start, busy or wait.`);
    if (isHelperSwapping(sessionName))
        return true;
    // "none" sends the walk to "wait" for ever: no place can come free, so the walk goes on to its end or to "start"
    if (isEveryPlaceStuck(repoFolder, sessionName))
        return false;
    return !isHelperPlaceFree(repoFolder, sessionName);
}

function printAnswerNone(subcommand: string, repoFolder: string, sessionName: string, argument: string): void {
    const isNone = isAnswerNone(subcommand, repoFolder, sessionName, argument);
    if (isNone)
        console.log("none");
}

function main(): void {
    const [subcommand, repoFolder, sessionName, argument, typeArgument] = process.argv.slice(2);
    if (subcommand === "assert") {
        storeHelperLimit(repoFolder, Number(argument));
        return assertHelperCount(sessionName, Number(argument));
    }
    if (subcommand === "wait")
        return waitForJobEnd(repoFolder, sessionName, Number(argument), typeArgument as WorkType);
    markEndedJobsReleased(repoFolder);
    // closeDoneChats(repoFolder, sessionName);
    if (subcommand === "start")
        return launchJob(repoFolder, sessionName, argument, typeArgument as WorkType);
    printAnswerNone(subcommand, repoFolder, sessionName, argument);
}

if (import.meta.main)
    main();
