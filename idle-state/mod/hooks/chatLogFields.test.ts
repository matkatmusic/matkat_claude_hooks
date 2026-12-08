import { test, expect } from 'claude-code/testing';
import { getIdleState } from './idleStateShared';
import { writeStateFileAndExit } from './stateWriting';
import { getStateObject, getAssistantMessage } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';
import { getErrorMessage, getStateMessages, resetIdleState } from './stateWritingTestHelpers';

function getTaskToolUseMessage(tool: string, input: Record<string, unknown>, text: string, isError?: true) {
    const toolUse = { tool_use_id: 'toolu_x', tool, input, text, isError };
    return { ...getAssistantMessage(''), toolUses: [toolUse] };
}

async function getWrittenStateForMessages(taskMessages: unknown[]) {
    resetIdleState();
    const { fake, engine } = createFakeEngine([...taskMessages, ...getStateMessages(JSON.stringify(getStateObject()))]);
    await writeStateFileAndExit(engine, false);
    return JSON.parse(fake.written[1]?.text ?? '');
}

async function assertWriteStateFileAndExitSetsCreatedTasksFromChatLog() {
    // TaskCreate results name the task numbers: the written file lists them once each, in first-seen order
    const state = await getWrittenStateForMessages([
        getTaskToolUseMessage('TaskCreate', { subject: 'a' }, 'Task #508 created successfully: a'),
        getTaskToolUseMessage('TaskCreate', { subject: 'b' }, 'Task #507 created successfully: b'),
        getTaskToolUseMessage('TaskCreate', { subject: 'a' }, 'Task #508 created successfully: a'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '9', status: 'completed' }, 'Updated task #9 status'),
    ]);
    expect(state.createdTasks).toEqual([508, 507]);
}

async function assertWriteStateFileAndExitSetsFinishedTasksFromChatLog() {
    // only completed and deleted TaskUpdate calls count, once each, even for a task this chat did not create
    const state = await getWrittenStateForMessages([
        getTaskToolUseMessage('TaskUpdate', { taskId: '12', status: 'in_progress' }, 'Updated task #12 status'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '12', status: 'completed' }, 'Updated task #12 status'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '3', status: 'deleted' }, 'Updated task #3 deleted'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '12', status: 'completed' }, 'Updated task #12 status'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '77', status: 'completed' }, 'Task not found', true),
    ]);
    expect(state.finishedTasks).toEqual([12, 3]);
}

async function assertWriteStateFileAndExitWritesEmptyTaskListsWhenNoTaskCalls() {
    // the agent's own createdTasks and finishedTasks values are overwritten by the chat log
    resetIdleState();
    const reply = JSON.stringify({ ...getStateObject(), createdTasks: [1], finishedTasks: [2] });
    const { fake, engine } = createFakeEngine(getStateMessages(reply));
    await writeStateFileAndExit(engine, false);
    const state = JSON.parse(fake.written[1]?.text ?? '');
    expect(state.createdTasks).toEqual([]);
    expect(state.finishedTasks).toEqual([]);
}

function getOldCustomTitleLine() {
    return '{"type":"custom-title","customTitle":"old name","sessionId":"abcdef1234567890"}';
}

function getNewCustomTitleLine() {
    return '{"type":"custom-title","customTitle":"new name","sessionId":"abcdef1234567890"}';
}

async function assertWriteStateFileAndExitPutsCustomTitleAndSessionIdFirst() {
    // the written file starts with customTitle, then sessionId, then the keys of the reply
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    fake.customTitleLines = `${getNewCustomTitleLine()}\n`;
    await writeStateFileAndExit(engine, false);
    const keys = Object.keys(JSON.parse(fake.written[1]?.text ?? ''));
    expect(keys[0]).toBe('customTitle');
    expect(keys[1]).toBe('sessionId');
    expect(keys).toContain('createdTasks');
}

async function assertWriteStateFileAndExitUsesLastCustomTitle() {
    // the chat log repeats the custom-title line: the newest line wins
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    fake.customTitleLines = `${getOldCustomTitleLine()}\n${getOldCustomTitleLine()}\n${getNewCustomTitleLine()}\n`;
    await writeStateFileAndExit(engine, false);
    expect(JSON.parse(fake.written[1]?.text ?? '').customTitle).toBe('new name');
}

async function assertWriteStateFileAndExitSetsCustomTitleToNullWhenNoMatch() {
    // the chat log has no custom-title line: customTitle is null
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    await writeStateFileAndExit(engine, false);
    expect(JSON.parse(fake.written[1]?.text ?? '').customTitle).toBeNull();
}

async function assertWriteStateFileAndExitSearchesTheSavedTranscriptPath() {
    // the title search runs on the chat log path that the Stop hook saved
    resetIdleState();
    getIdleState().transcriptPath = '/logs/saved.jsonl';
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    await writeStateFileAndExit(engine, false);
    expect(fake.argvs).toContainEqual(['rg', '--no-ignore', '--fixed-strings', '"type":"custom-title"', '/logs/saved.jsonl']);
}

async function assertWriteStateFileAndExitThrowsWithoutTranscriptPath() {
    // no Stop hook has saved a chat log path: the writer throws and writes no state file
    resetIdleState();
    getIdleState().transcriptPath = undefined;
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    const message = await writeStateFileAndExit(engine, false).catch(getErrorMessage);
    expect(message).toBeDefined();
    expect(fake.commands).toEqual([]);
}

test('writeStateFileAndExit sets createdTasks from the TaskCreate results in the chat log', assertWriteStateFileAndExitSetsCreatedTasksFromChatLog);
test('writeStateFileAndExit sets finishedTasks from the completed and deleted TaskUpdate calls in the chat log', assertWriteStateFileAndExitSetsFinishedTasksFromChatLog);
test('writeStateFileAndExit overwrites the agent task lists with empty lists when the chat log has no task calls', assertWriteStateFileAndExitWritesEmptyTaskListsWhenNoTaskCalls);
test('writeStateFileAndExit puts customTitle first and sessionId second in the state file', assertWriteStateFileAndExitPutsCustomTitleAndSessionIdFirst);
test('writeStateFileAndExit uses the last custom-title line in the chat log', assertWriteStateFileAndExitUsesLastCustomTitle);
test('writeStateFileAndExit sets customTitle to null when the chat log has no custom-title line', assertWriteStateFileAndExitSetsCustomTitleToNullWhenNoMatch);
test('writeStateFileAndExit searches the chat log path that the Stop hook saved', assertWriteStateFileAndExitSearchesTheSavedTranscriptPath);
test('writeStateFileAndExit throws when no chat log path was saved', assertWriteStateFileAndExitThrowsWithoutTranscriptPath);
