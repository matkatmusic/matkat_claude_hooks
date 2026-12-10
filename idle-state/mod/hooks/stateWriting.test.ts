import { test, expect } from 'claude-code/testing';
import { getExitKeyDelayMinutes, getMsPerMinute, getIdleState } from './idleStateShared';
import { writeStateFileAndExit } from './stateWriting';
import { getStateObject } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';
import { getStateMessages, resetIdleState } from './stateWritingTestHelpers';

async function assertWriteStateFileAndExitSkipsWhenAborted() {
    resetIdleState();
    getIdleState().isWritingState = true;
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    await writeStateFileAndExit(engine, true);
    expect(fake.written).toEqual([]);
    expect(fake.commands).toEqual([]);
    expect(getIdleState().isWritingState).toBe(false);
}

async function assertWriteStateFileAndExitWritesFileThenExits() {
    resetIdleState();
    getIdleState().isWritingState = true;
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    await writeStateFileAndExit(engine, false);
    expect(fake.written[0]).toEqual({ path: '/work/p/.idleState/.gitignore', text: '*\n' });
    const stateFile = fake.written[1];
    expect(stateFile?.path).toMatch(/^\/work\/p\/\.idleState\/\d{4}-\d{2}-\d{2}-\d{4}-abcdef12\.json$/);
    expect(JSON.parse(stateFile?.text ?? '').sessionId).toBe('abcdef1234567890');
    expect(getIdleState().stateFilePath).toBe(stateFile?.path);
    expect(getIdleState().isWritingState).toBe(false);
    expect(fake.commands).toEqual(['exit']);
    expect(fake.timers).toEqual([]);
}

async function assertWriteStateFileAndExitPushesKeysWhenProgramRuns() {
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    fake.foundPids = '123\n';
    await writeStateFileAndExit(engine, false);
    expect(JSON.parse(fake.written[1]?.text ?? '').runningPrograms[0].pids).toEqual([123]);
    expect(fake.timers).toHaveLength(1);
    expect(fake.timers[0]?.ms).toBe(getExitKeyDelayMinutes() * getMsPerMinute());
    await fake.timers[0]?.run();
    expect(fake.argvs[fake.argvs.length - 1]?.[0]).toBe('python3');
}

test('writeStateFileAndExit writes no file after an aborted turn', assertWriteStateFileAndExitSkipsWhenAborted);
test('writeStateFileAndExit writes the state file, then exits', assertWriteStateFileAndExitWritesFileThenExits);
test('writeStateFileAndExit pushes the exit keys when a program runs', assertWriteStateFileAndExitPushesKeysWhenProgramRuns);
