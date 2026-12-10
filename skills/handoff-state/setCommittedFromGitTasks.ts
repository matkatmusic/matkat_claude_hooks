import { existsSync, readdirSync } from "node:fs";

export interface TaskNumbers {
    createdTasks: number[];
    finishedTasks: number[];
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

export function getTranscriptPath(sessionId: string): string {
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

export function collectToolCalls(transcriptText: string): ToolCalls {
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

export function listTaskNumbers(toolCalls: ToolCalls): TaskNumbers {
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
