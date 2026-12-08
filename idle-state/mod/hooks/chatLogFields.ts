import type { EngineInterface } from 'claude-code';

interface TaskToolUse {
    tool: string;
    text?: string;
    isError?: boolean;
    input: Record<string, unknown>;
}

interface TaskMessage {
    toolUses: TaskToolUse[];
}

interface TaskNumberState {
    createdTasks?: number[];
    finishedTasks?: number[];
}

function addCreatedTaskNumber(createdTasks: number[], text: string) {
    const createdMatch = text.match(/^Task #(\d+) created successfully/);
    if (createdMatch === null)
        throw new Error(`idle-state: TaskCreate result has no task number: ${text}`);
    const taskNumber = Number(createdMatch[1]);
    const isKnownTask = createdTasks.includes(taskNumber);
    if (!isKnownTask)
        createdTasks.push(taskNumber);
}

function addFinishedTaskNumber(finishedTasks: number[], input: Record<string, unknown>) {
    let isFinishing = input.status === 'completed';
    if (input.status === 'deleted')
        isFinishing = true;
    if (!isFinishing)
        return;
    const taskNumber = Number(input.taskId);
    const isKnownTask = finishedTasks.includes(taskNumber);
    if (!isKnownTask)
        finishedTasks.push(taskNumber);
}

function addTaskNumbersFromToolUse(toolUse: TaskToolUse, createdTasks: number[], finishedTasks: number[]) {
    if (toolUse.text === undefined)
        return;
    if (toolUse.isError)
        return;
    if (toolUse.tool === 'TaskCreate')
        addCreatedTaskNumber(createdTasks, toolUse.text);
    if (toolUse.tool === 'TaskUpdate')
        addFinishedTaskNumber(finishedTasks, toolUse.input);
}

export function setTaskNumbersFromMessages(messages: TaskMessage[], state: TaskNumberState) {
    const createdTasks: number[] = [];
    const finishedTasks: number[] = [];
    for (const message of messages) {
        for (const toolUse of message.toolUses)
            addTaskNumbersFromToolUse(toolUse, createdTasks, finishedTasks);
    }
    state.createdTasks = createdTasks;
    state.finishedTasks = finishedTasks;
}

export async function readCustomTitleFromTranscript($: EngineInterface, transcriptPath: string) {
    const found = await $.process.run(['rg', '--no-ignore', '--fixed-strings', '"type":"custom-title"', transcriptPath]);
    if (found.exitCode === 1)
        return null;
    if (found.exitCode > 1)
        throw new Error(`idle-state: rg failed: ${found.stderr}`);
    let lastLine = '';
    for (const line of found.stdout.split('\n')) {
        if (line !== '')
            lastLine = line;
    }
    return JSON.parse(lastLine).customTitle;
}
