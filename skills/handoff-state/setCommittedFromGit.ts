#!/usr/bin/env bun
// Sets isCommitted on each done item of <root>/.idleState/<file>.json from git, then writes the file back.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

interface DoneItem {
    files?: string[];
    isCommitted?: boolean;
    error?: string;
}

interface TaskNumbers {
    createdTasks: number[];
    finishedTasks: number[];
}

interface IdleState extends Partial<TaskNumbers> {
    sessionId: string;
    done: DoneItem[];
}

interface TranscriptBlock {
    type: string;
}

interface ToolUseBlock extends TranscriptBlock {
    id: string;
    name: string;
    input: { status?: string; taskId?: string };
}

interface ToolResultBlock extends TranscriptBlock {
    tool_use_id: string;
    is_error?: boolean;
    content: string | { text: string }[];
}

interface TranscriptEntry {
    type: string;
    message: { content: TranscriptBlock[] };
}

interface ToolCalls {
    toolUses: ToolUseBlock[];
    toolResultsById: Map<string, ToolResultBlock>;
}

function getNearestExistingFolder(path: string): string {
    let folder = dirname(path);
    let hasFolder = existsSync(folder);
    while (!hasFolder) {
        folder = dirname(folder);
        hasFolder = existsSync(folder);
    }
    return folder;
}

// a folder is checked from inside: the folder above a repository root is outside that repository
function getGitCheckTarget(path: string): { folder: string; pathspec: string } {
    const hasPath = existsSync(path);
    if (hasPath) {
        const isFolder = statSync(path).isDirectory();
        if (isFolder)
            return { folder: path, pathspec: "." };
    }
    const folder = getNearestExistingFolder(path);
    return { folder, pathspec: path.slice(folder.length + 1) };
}

function getFileCommitState(root: string, file: string): string {
    const path = resolve(root, file);
    // git cannot check its own ".git" folder: it fails, or it answers for another folder
    const isInsideGitFolder = path.split("/").includes(".git");
    if (isInsideGitFolder)
        return "outside a git repository";
    const { folder, pathspec } = getGitCheckTarget(path);
    const status = spawnSync("git", ["-C", folder, "status", "--porcelain", "--", pathspec], { encoding: "utf8" });
    if (status.status !== 0) {
        const isNotGitRepository = status.stderr.includes("not a git repository");
        if (isNotGitRepository)
            return "outside a git repository";
        throw new Error(`git status failed for ${path}: ${status.stderr}`);
    }
    return status.stdout === "" ? "committed" : "changed";
}

function setDoneItemCommittedFromFiles(root: string, doneItem: DoneItem, files: string[]): void {
    let isCommitted = true;
    for (const file of files) {
        const fileCommitState = getFileCommitState(root, file);
        if (fileCommitState === "outside a git repository")
            doneItem.error = "file is outside a git repository";
        if (fileCommitState !== "committed")
            isCommitted = false;
    }
    doneItem.isCommitted = isCommitted;
}

function setDoneItemCommittedFromGit(root: string, doneItem: DoneItem): void {
    const files = doneItem.files;
    const hasFilesKey = files !== undefined;
    if (!hasFilesKey) {
        doneItem.isCommitted = false;
        doneItem.error = "no files in state reply from agent";
        return;
    }
    setDoneItemCommittedFromFiles(root, doneItem, files);
}

function getTranscriptPath(sessionId: string): string {
    const projectsFolder = `${process.env.HOME}/.claude/projects`;
    const transcriptPaths: string[] = [];
    for (const projectFolderName of readdirSync(projectsFolder)) {
        const candidatePath = `${projectsFolder}/${projectFolderName}/${sessionId}.jsonl`;
        const hasCandidate = existsSync(candidatePath);
        if (hasCandidate)
            transcriptPaths.push(candidatePath);
    }
    if (transcriptPaths.length !== 1)
        throw new Error(`expected one transcript for session ${sessionId}, found ${transcriptPaths.length}`);
    return transcriptPaths[0]!;
}

function getToolResultText(content: ToolResultBlock["content"]): string {
    if (typeof content === "string")
        return content;
    let text = "";
    for (const block of content)
        text += block.text;
    return text;
}

function collectEntryToolCalls(entry: TranscriptEntry, toolUses: ToolUseBlock[], toolResultsById: Map<string, ToolResultBlock>): void {
    if (entry.type === "assistant") {
        for (const block of entry.message.content) {
            if (block.type === "tool_use")
                toolUses.push(block as ToolUseBlock);
        }
    }
    if (entry.type === "user") {
        for (const block of entry.message.content) {
            if (block.type === "tool_result")
                toolResultsById.set((block as ToolResultBlock).tool_use_id, block as ToolResultBlock);
        }
    }
}

function collectToolCalls(transcriptText: string): ToolCalls {
    const toolUses: ToolUseBlock[] = [];
    const toolResultsById = new Map<string, ToolResultBlock>();
    for (const line of transcriptText.split("\n")) {
        if (line === "")
            continue;
        const entry: TranscriptEntry = JSON.parse(line);
        collectEntryToolCalls(entry, toolUses, toolResultsById);
    }
    return { toolUses, toolResultsById };
}

function getCreatedTaskNumber(toolResult: ToolResultBlock): number {
    const resultText = getToolResultText(toolResult.content);
    const createdMatch = resultText.match(/^Task #(\d+) created successfully/);
    if (createdMatch === null)
        throw new Error(`TaskCreate result has no task number: ${resultText}`);
    return Number(createdMatch[1]);
}

function isFinishingUpdate(toolUse: ToolUseBlock): boolean {
    let isFinishing = toolUse.input.status === "completed";
    if (toolUse.input.status === "deleted")
        isFinishing = true;
    return isFinishing;
}

function appendTaskNumber(taskNumbers: number[], taskNumber: number): void {
    const isKnown = taskNumbers.includes(taskNumber);
    if (!isKnown)
        taskNumbers.push(taskNumber);
}

function appendToolCallTaskNumbers(taskNumbers: TaskNumbers, toolUse: ToolUseBlock, toolResult: ToolResultBlock): void {
    if (toolUse.name === "TaskCreate")
        appendTaskNumber(taskNumbers.createdTasks, getCreatedTaskNumber(toolResult));
    if (toolUse.name === "TaskUpdate") {
        const isFinishing = isFinishingUpdate(toolUse);
        if (isFinishing)
            appendTaskNumber(taskNumbers.finishedTasks, Number(toolUse.input.taskId));
    }
}

function listTaskNumbers(toolCalls: ToolCalls): TaskNumbers {
    const taskNumbers: TaskNumbers = { createdTasks: [], finishedTasks: [] };
    for (const toolUse of toolCalls.toolUses) {
        const toolResult = toolCalls.toolResultsById.get(toolUse.id);
        if (toolResult === undefined)
            continue;
        if (toolResult.is_error)
            continue;
        appendToolCallTaskNumbers(taskNumbers, toolUse, toolResult);
    }
    return taskNumbers;
}

function setTaskNumbersFromTranscript(state: IdleState): void {
    const transcriptText = readFileSync(getTranscriptPath(state.sessionId), "utf8");
    const toolCalls = collectToolCalls(transcriptText);
    const taskNumbers = listTaskNumbers(toolCalls);
    state.createdTasks = taskNumbers.createdTasks;
    state.finishedTasks = taskNumbers.finishedTasks;
}

export function setCommittedFromGit(statePath: string): void {
    const root = dirname(dirname(resolve(statePath)));
    const state: IdleState = JSON.parse(readFileSync(statePath, "utf8"));
    for (const doneItem of state.done)
        setDoneItemCommittedFromGit(root, doneItem);
    setTaskNumbersFromTranscript(state);
    writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
}

function main(): void {
    setCommittedFromGit(process.argv[2]);
}

if (import.meta.main)
    main();
