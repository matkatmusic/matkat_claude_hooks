import { test, expect } from 'claude-code/testing';
import { getIdleState } from './idleStateShared';
import { writeStateFileAndExit } from './stateWriting';
import { getStateObject } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';
import { getErrorMessage, getStateMessages, resetIdleState } from './stateWritingTestHelpers';
import { getNewCustomTitleLine, getTaskToolUseMessage, getWrittenStateForMessages } from './chatLogFieldsTestHelpers';

test('writeStateFileAndExit sets createdTasks from the TaskCreate results in the chat log', async () => {
    // TaskCreate results name the task numbers: the written file lists them once each, in first-seen order
    const state = await getWrittenStateForMessages([
        getTaskToolUseMessage('TaskCreate', { subject: 'a' }, 'Task #508 created successfully: a'),
        getTaskToolUseMessage('TaskCreate', { subject: 'b' }, 'Task #507 created successfully: b'),
        getTaskToolUseMessage('TaskCreate', { subject: 'a' }, 'Task #508 created successfully: a'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '9', status: 'completed' }, 'Updated task #9 status'),
    ]);
    expect(state.createdTasks).toEqual([508, 507]);
});
test('writeStateFileAndExit sets finishedTasks from the completed and deleted TaskUpdate calls in the chat log', async () => {
    // only completed and deleted TaskUpdate calls count, once each, even for a task this chat did not create
    const state = await getWrittenStateForMessages([
        getTaskToolUseMessage('TaskUpdate', { taskId: '12', status: 'in_progress' }, 'Updated task #12 status'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '12', status: 'completed' }, 'Updated task #12 status'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '3', status: 'deleted' }, 'Updated task #3 deleted'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '12', status: 'completed' }, 'Updated task #12 status'),
        getTaskToolUseMessage('TaskUpdate', { taskId: '77', status: 'completed' }, 'Task not found', true),
    ]);
    expect(state.finishedTasks).toEqual([12, 3]);
});
test('writeStateFileAndExit overwrites the agent task lists with empty lists when the chat log has no task calls', async () => {
    // the agent's own createdTasks and finishedTasks values are overwritten by the chat log
    resetIdleState();
    const reply = JSON.stringify({ ...getStateObject(), createdTasks: [1], finishedTasks: [2] });
    const { fake, engine } = createFakeEngine(getStateMessages(reply));
    await writeStateFileAndExit(engine, false);
    const state = JSON.parse(fake.written[1]?.text ?? '');
    expect(state.createdTasks).toEqual([]);
    expect(state.finishedTasks).toEqual([]);
});
test('writeStateFileAndExit puts customTitle first and sessionId second in the state file', async () => {
    // the written file starts with customTitle, then sessionId, then the keys of the reply
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    fake.customTitleLines = `${getNewCustomTitleLine()}\n`;
    await writeStateFileAndExit(engine, false);
    const keys = Object.keys(JSON.parse(fake.written[1]?.text ?? ''));
    expect(keys[0]).toBe('customTitle');
    expect(keys[1]).toBe('sessionId');
    expect(keys).toContain('createdTasks');
});
test('writeStateFileAndExit uses the last custom-title line in the chat log', async () => {
    // the chat log repeats the custom-title line: the newest line wins
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    const oldCustomTitleLine = '{"type":"custom-title","customTitle":"old name","sessionId":"abcdef1234567890"}';
    fake.customTitleLines = `${oldCustomTitleLine}\n${oldCustomTitleLine}\n${getNewCustomTitleLine()}\n`;
    await writeStateFileAndExit(engine, false);
    expect(JSON.parse(fake.written[1]?.text ?? '').customTitle).toBe('new name');
});
test('writeStateFileAndExit sets customTitle to null when the chat log has no custom-title line', async () => {
    // the chat log has no custom-title line: customTitle is null
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    await writeStateFileAndExit(engine, false);
    expect(JSON.parse(fake.written[1]?.text ?? '').customTitle).toBeNull();
});
test('writeStateFileAndExit searches the chat log path that the Stop hook saved', async () => {
    // the title search runs on the chat log path that the Stop hook saved
    resetIdleState();
    getIdleState().transcriptPath = '/logs/saved.jsonl';
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    await writeStateFileAndExit(engine, false);
    expect(fake.argvs).toContainEqual(['rg', '--no-ignore', '--fixed-strings', '"type":"custom-title"', '/logs/saved.jsonl']);
});
test('writeStateFileAndExit throws when no chat log path was saved', async () => {
    // no Stop hook has saved a chat log path: the writer throws and writes no state file
    resetIdleState();
    getIdleState().transcriptPath = undefined;
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    const message = await writeStateFileAndExit(engine, false).catch(getErrorMessage);
    expect(message).toBeDefined();
    expect(fake.commands).toEqual([]);
});
