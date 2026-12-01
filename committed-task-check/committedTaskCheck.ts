#!/usr/bin/env bun
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename } from "node:path";
// import { getSessionStatePath, readSessionState, writeSessionState } from "../shared/sessionState.ts";
import { getSessionStatePath, readSessionState, updateSessionState } from "../shared/sessionState.ts";
import { buildSubjectListForStatus, findTaskFolder, writeBlockDecision } from "../shared/sessionTasks.ts";
import { DISPATCHER_DIR, getSetting, getValues, readSettings } from "../shared/settings.ts";
import { readChatWork, type ChatWork } from "./readChatWork.ts";
// Stop hook: after new commits, tell the agent to mark the matching open tasks completed.

const NO_PENDING_TASKS_LINE = "No pending tasks.";
const NO_IN_PROGRESS_TASKS_LINE = "No in progress tasks.";

// The next whole second, so a commit already reported is not reported again (git dates have whole seconds).
function getNextWholeSecond(): number {
    return Math.floor(Date.now() / 1000) + 1;
}

function findRepoFolder(cwd: string): string | undefined {
    const result = spawnSync("git", ["-C", cwd, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    if (result.status !== 0)
        return undefined;
    return result.stdout.trim();
}

function listSubmodulePaths(repoFolder: string): string[] {
    const output = execFileSync("git", ["-C", repoFolder, "submodule", "foreach", "--quiet", "--recursive", "echo $displaypath"], { encoding: "utf8" });
    const submodulePaths: string[] = [];
    for (const line of output.split("\n")) {
        if (line === "")
            continue;
        submodulePaths.push(line);
    }
    return submodulePaths;
}

/* disabled: the message lists only this chat's commits, with no task filter
function listNewCommits(folder: string, sinceSeconds: number): string {
    return execFileSync("git", ["-C", folder, "log", "--all", `--since=@${sinceSeconds}`, "--name-only", "--format=commit %h %s"], { encoding: "utf8" }).trim();
}

function buildNewCommitsText(repoFolder: string, sinceSeconds: number): string {
    const sections: string[] = [];
    const repoCommits = listNewCommits(repoFolder, sinceSeconds);
    if (repoCommits !== "")
        sections.push(repoCommits);
    for (const submodulePath of listSubmodulePaths(repoFolder)) {
        const submoduleCommits = listNewCommits(`${repoFolder}/${submodulePath}`, sinceSeconds);
        if (submoduleCommits !== "")
            sections.push(`Submodule ${submodulePath}:\n${submoduleCommits}`);
    }
    return sections.join("\n\n");
}

// function listNewCommitLines(folder: string, sinceSeconds: number): string {
//     return execFileSync("git", ["-C", folder, "log", "--all", `--since=@${sinceSeconds}`, "--format=commit %h %s"], { encoding: "utf8" }).trim();
// }

type CommitEntry = { hash: string; message: string };

function listNewCommitEntries(folder: string, sinceSeconds: number): CommitEntry[] {
    const output = execFileSync("git", ["-C", folder, "log", "--all", `--since=@${sinceSeconds}`, "-z", "--format=%h%n%B"], { encoding: "utf8" });
    const entries: CommitEntry[] = [];
    for (const rawEntry of output.split("\0")) {
        const entry = rawEntry.replace(/^\n+/, "");
        if (entry === "")
            continue;
        const firstNewlineIndex = entry.indexOf("\n");
        if (firstNewlineIndex === -1) {
            entries.push({ hash: entry, message: "" });
            continue;
        }
        entries.push({ hash: entry.slice(0, firstNewlineIndex), message: entry.slice(firstNewlineIndex + 1) });
    }
    return entries;
}

function readTaskNumbersOfCommitMessage(message: string): number[] {
    const trimmedMessage = message.trim();
    if (!trimmedMessage.startsWith("{"))
        return [];
    const parsedMessage = JSON.parse(trimmedMessage);
    return parsedMessage.tasks;
}

function readSubjectOfCommitMessage(message: string): string {
    const trimmedMessage = message.trim();
    if (!trimmedMessage.startsWith("{"))
        return trimmedMessage.split("\n")[0];
    const parsedMessage = JSON.parse(trimmedMessage);
    return parsedMessage.subject;
}

function buildNewCommitLinesText(repoFolder: string, sinceSeconds: number): string {
    const sections: string[] = [];
    const repoLines: string[] = [];
    for (const entry of listNewCommitEntries(repoFolder, sinceSeconds))
        repoLines.push(`commit ${entry.hash} ${readSubjectOfCommitMessage(entry.message)}`);
    if (repoLines.length > 0)
        sections.push(repoLines.join("\n"));
    for (const submodulePath of listSubmodulePaths(repoFolder)) {
        const submoduleLines: string[] = [];
        for (const entry of listNewCommitEntries(`${repoFolder}/${submodulePath}`, sinceSeconds))
            submoduleLines.push(`commit ${entry.hash} ${readSubjectOfCommitMessage(entry.message)}`);
        if (submoduleLines.length > 0)
            sections.push(`Submodule ${submodulePath}:\n${submoduleLines.join("\n")}`);
    }
    return sections.join("\n\n");
}

// function listNewCommitMessages(folder: string, sinceSeconds: number): string {
//     return execFileSync("git", ["-C", folder, "log", "--all", `--since=@${sinceSeconds}`, "--format=%B"], { encoding: "utf8" });
// }

function listTaskNumbersInCommitMessages(repoFolder: string, sinceSeconds: number): Set<number> {
    const taskNumbers = new Set<number>();
    const folders = [repoFolder];
    for (const submodulePath of listSubmodulePaths(repoFolder))
        folders.push(`${repoFolder}/${submodulePath}`);
    for (const folder of folders) {
        // const messages = listNewCommitMessages(folder, sinceSeconds);
        // for (const match of messages.matchAll(/#(\d+)/g))
        //     taskNumbers.add(Number(match[1]));
        for (const entry of listNewCommitEntries(folder, sinceSeconds)) {
            for (const taskNumber of readTaskNumbersOfCommitMessage(entry.message))
                taskNumbers.add(taskNumber);
        }
    }
    return taskNumbers;
}

function buildNamedOpenTasksText(taskFolder: string, taskNumbers: Set<number>): string {
    const pendingLines = buildSubjectListForStatus(taskFolder, "pending");
    const inProgressLines = buildSubjectListForStatus(taskFolder, "in_progress");
    const sections: string[] = [];
    if (pendingLines !== NO_PENDING_TASKS_LINE) {
        const namedPendingLines: string[] = [];
        for (const line of pendingLines.split("\n")) {
            const taskNumber = Number(line.slice(1, line.indexOf(" ")));
            if (taskNumbers.has(taskNumber))
                namedPendingLines.push(line);
        }
        if (namedPendingLines.length > 0)
            sections.push(`Pending:\n${namedPendingLines.join("\n")}`);
    }
    if (inProgressLines !== NO_IN_PROGRESS_TASKS_LINE) {
        const namedInProgressLines: string[] = [];
        for (const line of inProgressLines.split("\n")) {
            const taskNumber = Number(line.slice(1, line.indexOf(" ")));
            if (taskNumbers.has(taskNumber))
                namedInProgressLines.push(line);
        }
        if (namedInProgressLines.length > 0)
            sections.push(`In progress:\n${namedInProgressLines.join("\n")}`);
    }
    return sections.join("\n");
}

// */

function buildOpenTasksText(taskFolder: string): string {
    const pendingLines = buildSubjectListForStatus(taskFolder, "pending");
    const inProgressLines = buildSubjectListForStatus(taskFolder, "in_progress");
    const sections: string[] = [];
    if (pendingLines !== NO_PENDING_TASKS_LINE)
        sections.push(`Pending:\n${pendingLines}`);
    if (inProgressLines !== NO_IN_PROGRESS_TASKS_LINE)
        sections.push(`In progress:\n${inProgressLines}`);
    return sections.join("\n");
}

const COMMIT_QUESTION = "Has any work that you, this Claude instance, committed been linked to a shared task list item? If that item is fully done, mark it completed with TaskUpdate.";

interface Commit {
    fullHash: string;
    headerLine: string;
    files: string[];
}

interface FolderCommits {
    folder: string;
    heading: string;
    commits: Commit[];
}

function listCommitsWithFiles(folder: string, sinceSeconds: number): Commit[] {
    const output = execFileSync("git", ["-C", folder, "-c", "core.quotePath=false", "log", "--all", `--since=@${sinceSeconds}`, "--name-only", "--format=%x01%H%ncommit %h %s"], { encoding: "utf8" });
    const commits: Commit[] = [];
    for (const record of output.split("\x01")) {
        if (record === "")
            continue;
        const [fullHash, headerLine, ...fileLines] = record.split("\n");
        const files: string[] = [];
        for (const fileLine of fileLines) {
            if (fileLine !== "")
                files.push(fileLine);
        }
        commits.push({ fullHash, headerLine, files });
    }
    return commits;
}

function listNewFolderCommits(repoFolder: string, sinceSeconds: number): FolderCommits[] {
    const folderCommits: FolderCommits[] = [];
    const repoCommits = listCommitsWithFiles(repoFolder, sinceSeconds);
    if (repoCommits.length > 0)
        folderCommits.push({ folder: repoFolder, heading: "", commits: repoCommits });
    for (const submodulePath of listSubmodulePaths(repoFolder)) {
        const folder = `${repoFolder}/${submodulePath}`;
        const submoduleCommits = listCommitsWithFiles(folder, sinceSeconds);
        if (submoduleCommits.length > 0)
            folderCommits.push({ folder, heading: `Submodule ${submodulePath}:\n`, commits: submoduleCommits });
    }
    return folderCommits;
}

function isCommitOfThisChat(commit: Commit, folder: string, chatWork: ChatWork): boolean {
    for (const hashWord of chatWork.commitHashWords) {
        if (commit.fullHash.startsWith(hashWord))
            return true;
    }
    for (const file of commit.files) {
        if (chatWork.editedFiles.has(`${folder}/${file}`))
            return true;
    }
    return false;
}

function buildChatCommitsText(folderCommits: FolderCommits[], chatWork: ChatWork): string {
    const sections: string[] = [];
    for (const { folder, heading, commits } of folderCommits) {
        const keptTexts: string[] = [];
        for (const commit of commits) {
            if (isCommitOfThisChat(commit, folder, chatWork))
                keptTexts.push([commit.headerLine, "", ...commit.files].join("\n"));
        }
        if (keptTexts.length > 0)
            sections.push(`${heading}${keptTexts.join("\n")}`);
    }
    return sections.join("\n\n");
}

function readLastCheckSeconds(markerSeconds: number | undefined, transcriptPath: string): number {
    if (markerSeconds !== undefined)
        return markerSeconds;
    return Math.floor(statSync(transcriptPath).birthtimeMs / 1000);
}

function writeLastCommitCheck(statePath: string, seconds: number): void {
    // const state = readSessionState(statePath);
    // state.lastCommitCheckSeconds = seconds;
    // writeSessionState(statePath, state);
    updateSessionState(statePath, (state) => {
        state.lastCommitCheckSeconds = seconds;
    });
}

function buildRoadmapInstruction(repoFolder: string, taskFolder: string): string {
    const roadmapFile = `${repoFolder}/plans/${basename(taskFolder)}-roadmap.json`;
    const roadmapExists = existsSync(roadmapFile);
    if (!roadmapExists)
        return "";
    const scriptPath = `${import.meta.dirname}/markRoadmapTaskCompleted.ts`;
    return ` After each TaskUpdate that marks a task completed, run this command with the task number: bun "${scriptPath}" "${roadmapFile}" <task number>`;
}

const input = JSON.parse(readFileSync(0, "utf8"));
if (input.stop_hook_active)
    process.exit(0);

const teamJob = process.env.CLAUDE_TMUX_TEAM_JOB;
if (teamJob !== undefined) {
    const teamValues = getValues(readSettings(DISPATCHER_DIR), "claude-tmux-team");
    if (teamJob !== teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"]) {
        if (teamJob !== teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"])
            process.exit(0);
    }
}

const taskFolder = findTaskFolder();
if (taskFolder === undefined)
    process.exit(0);

const repoFolder = findRepoFolder(input.cwd);
if (repoFolder === undefined)
    process.exit(0);

const statePath = getSessionStatePath(input.session_id, getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR"));
const state = readSessionState(statePath);
const lastCheckSeconds = readLastCheckSeconds(state.lastCommitCheckSeconds, input.transcript_path);

// const newCommitsText = buildNewCommitsText(repoFolder, lastCheckSeconds);
// if (newCommitsText === "")
//     process.exit(0);
const folderCommits = listNewFolderCommits(repoFolder, lastCheckSeconds);
if (folderCommits.length === 0)
    process.exit(0);

writeLastCommitCheck(statePath, getNextWholeSecond());

// with no open task there is nothing to close
if (buildOpenTasksText(taskFolder) === "")
    process.exit(0);

const chatCommitsText = buildChatCommitsText(folderCommits, readChatWork(input.transcript_path));
if (chatCommitsText === "")
    process.exit(0);

const messageSections = [COMMIT_QUESTION, chatCommitsText];
const roadmapInstruction = buildRoadmapInstruction(repoFolder, taskFolder);
if (roadmapInstruction !== "")
    messageSections.push(roadmapInstruction.trim());
writeBlockDecision(messageSections.join("\n\n"));

// if (teamJob !== undefined) {
//     const namedTaskNumbers = listTaskNumbersInCommitMessages(repoFolder, lastCheckSeconds);
//     const namedTasksText = buildNamedOpenTasksText(taskFolder, namedTaskNumbers);
//     if (namedTasksText === "")
//         process.exit(0);
//     const newCommitLinesText = buildNewCommitLinesText(repoFolder, lastCheckSeconds);
//     writeBlockDecision(
//         `New commits exist since the last check:\n\n${newCommitLinesText}\n\nOpen tasks:\n${namedTasksText}\n\n` +
//         "Mark a task as completed with TaskUpdate only when a listed commit clearly holds that task's work. " +
//         "The task list is shared by all chats. Leave a task alone when you are unsure." +
//         buildRoadmapInstruction(repoFolder, taskFolder),
//     );
// } else {
//     const openTasksText = buildOpenTasksText(taskFolder);
//     if (openTasksText === "")
//         process.exit(0);
//
//     writeBlockDecision(
//         `New commits exist since the last check:\n\n${newCommitsText}\n\nOpen tasks:\n${openTasksText}\n\n` +
//         "Mark a task as completed with TaskUpdate only when a listed commit clearly holds that task's work. " +
//         "The task list is shared by all chats. Leave a task alone when you are unsure." +
//         buildRoadmapInstruction(repoFolder, taskFolder),
//     );
// }
