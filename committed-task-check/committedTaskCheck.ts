#!/usr/bin/env bun
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { getSessionStatePath, readSessionState, updateSessionState } from "../shared/sessionState.ts";
import type { SessionState } from "../shared/sessionState.ts";
import { findTaskFolder, writeBlockDecision } from "../shared/sessionTasks.ts";
import { getDispatcherDirectory, getSetting, getValues, readSettings } from "../shared/settings.ts";
import { buildChatCommitsText, findRepoFolder, listNewFolderCommits } from "./chatCommits.ts";
import { buildOpenTasksText } from "./openTasksText.ts";
import { readChatWork } from "./readChatWork.ts";
// Stop hook: after new commits, tell the agent to mark the matching open tasks completed.

// The next whole second, so a commit already reported is not reported again (git dates have whole seconds).
function getNextWholeSecond(): number {
    return Math.floor(Date.now() / 1000) + 1;
}

function getCommitQuestion(): string {
    return "Has any work that you, this Claude instance, committed been linked to a shared task list item? If that item is fully done, mark it completed with TaskUpdate.";
}

function readLastCheckSeconds(markerSeconds: number | undefined, transcriptPath: string): number {
    if (markerSeconds !== undefined)
        return markerSeconds;
    return Math.floor(statSync(transcriptPath).birthtimeMs / 1000);
}

function setLastCommitCheckSeconds(seconds: number, state: SessionState): void {
    state.lastCommitCheckSeconds = seconds;
}

function writeLastCommitCheck(statePath: string, seconds: number): void {
    updateSessionState(statePath, setLastCommitCheckSeconds.bind(null, seconds));
}

function buildRoadmapInstruction(repoFolder: string, taskFolder: string): string {
    const roadmapFile = `${repoFolder}/plans/${basename(taskFolder)}-roadmap.json`;
    const roadmapExists = existsSync(roadmapFile);
    if (!roadmapExists)
        return "";
    const scriptPath = `${import.meta.dirname}/markRoadmapTaskCompleted.ts`;
    return ` After each TaskUpdate that marks a task completed, run this command with the task number: bun "${scriptPath}" "${roadmapFile}" <task number>`;
}

interface StopHookInput {
    hook_event_name?: string;
    stop_hook_active?: boolean;
    cwd: string;
    session_id: string;
    transcript_path: string;
    settings?: Record<string, string>;
}

function getCommitListPath(input: StopHookInput): string {
    return `${getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR")}/${input.session_id}-committed-task-check.txt`;
}

function writeCommitListFile(commitListPath: string, chatCommitsText: string): void {
    mkdirSync(dirname(commitListPath), { recursive: true });
    writeFileSync(commitListPath, chatCommitsText);
}

function removeCommitListFile(input: StopHookInput): void {
    rmSync(getCommitListPath(input), { force: true });
}

function isTeamJobIgnored(): boolean {
    const teamJob = process.env.CLAUDE_TMUX_TEAM_JOB;
    if (teamJob === undefined)
        return false;
    const teamValues = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
    if (teamJob === teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"])
        return false;
    if (teamJob === teamValues["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"])
        return false;
    return true;
}

function collectNewFolderCommits(input: StopHookInput, repoFolder: string): ReturnType<typeof listNewFolderCommits> {
    const statePath = getSessionStatePath(input.session_id, getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR"));
    const state = readSessionState(statePath);
    const lastCheckSeconds = readLastCheckSeconds(state.lastCommitCheckSeconds, input.transcript_path);
    const folderCommits = listNewFolderCommits(repoFolder, lastCheckSeconds);
    // if (folderCommits.length === 0)
    //     return folderCommits;
    // writeLastCommitCheck(statePath, getNextWholeSecond());
    return folderCommits;
}

function buildChatMessage(input: StopHookInput, taskFolder: string, repoFolder: string, folderCommits: ReturnType<typeof listNewFolderCommits>): string {
    // with no open task there is nothing to close
    const openTasksText = buildOpenTasksText(taskFolder);
    if (openTasksText === "")
        return "";
    const chatCommitsText = buildChatCommitsText(folderCommits, readChatWork(input.transcript_path));
    if (chatCommitsText === "")
        return "";
    const commitListPath = getCommitListPath(input);
    writeCommitListFile(commitListPath, chatCommitsText);
    // const messageSections = [getCommitQuestion(), chatCommitsText];
    const messageSections = [getCommitQuestion(), `The commits and their files are listed in this file: ${commitListPath}`];
    const roadmapInstruction = buildRoadmapInstruction(repoFolder, taskFolder);
    if (roadmapInstruction !== "")
        messageSections.push(roadmapInstruction.trim());
    return messageSections.join("\n\n");
}

function buildBlockMessage(input: StopHookInput): string {
    const taskFolder = findTaskFolder();
    if (taskFolder === undefined)
        return "";
    const repoFolder = findRepoFolder(input.cwd);
    if (repoFolder === undefined)
        return "";
    const folderCommits = collectNewFolderCommits(input, repoFolder);
    if (folderCommits.length === 0)
        return "";
    // The marker moves after the file write, so a failed write loses no commit.
    const nextCheckSeconds = getNextWholeSecond();
    const chatMessage = buildChatMessage(input, taskFolder, repoFolder, folderCommits);
    writeLastCommitCheck(getSessionStatePath(input.session_id, getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR")), nextCheckSeconds);
    return chatMessage;
}

function blockStopAfterNewCommits(input: StopHookInput): void {
    if (input.stop_hook_active)
        process.exit(0);
    const teamJobIgnored = isTeamJobIgnored();
    if (teamJobIgnored)
        process.exit(0);
    const blockMessage = buildBlockMessage(input);
    if (blockMessage === "")
        process.exit(0);
    writeBlockDecision(blockMessage);
}

function main(): void {
    const input: StopHookInput = JSON.parse(readFileSync(0, "utf8"));
    const isSessionEnd = input.hook_event_name === "SessionEnd";
    if (isSessionEnd)
        return removeCommitListFile(input);
    blockStopAfterNewCommits(input);
}

if (import.meta.main) {
    main();
}
