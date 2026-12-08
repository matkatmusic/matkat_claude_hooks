import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import {
    ANSWER,
    IDLE_MS,
    MARKER_PATH_END,
    NO_PROCESS_FOUND,
    STATE_OBJECT,
    STOP_EVENT,
    TEMPLATE_TEXT,
    createRecordedCalls,
    getAssistantMessage,
    getUserMessage,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';

type TestClock = ReturnType<typeof setUpClockAndEnv>;

function getProcessResultWithServer(_$: EngineInterface, e: { argv: string[] }) {
    const isServer = e.argv[2] === 'bun run server';
    if (isServer)
        return { value: { exitCode: 0, stdout: '123\n456\n', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    return { value: NO_PROCESS_FOUND };
}

function createIdleChatMessagesGetter(submitted: string[]) {
    function getMessages() {
        return {
            value: [
                getAssistantMessage('an old reply'),
                getUserMessage(`The idle-state plugin sent a message:\n${submitted[0]}`),
                getAssistantMessage(JSON.stringify(STATE_OBJECT)),
                getAssistantMessage(''),
                getAssistantMessage('I ran the turn-done script.'),
            ],
        };
    }
    return getMessages;
}

function getExpectedStateFileContent() {
    return {
        ...STATE_OBJECT,
        customTitle: null,
        sessionId: 'abcdef1234567890',
        createdTasks: [],
        finishedTasks: [],
        runningPrograms: [
            { command: 'bun run server', purpose: 'serves the app', pids: [123, 456], isRunning: true },
            { command: 'bun run watcher', purpose: 'watches files', pids: [], isRunning: false },
        ],
    };
}

function assertWrittenFilesHoldMarkerIgnoreFileAndState(written: RecordedCalls['written']) {
    expect(written).toHaveLength(3);
    expect(written[0]!.path.endsWith(MARKER_PATH_END)).toBe(true);
    expect(written[1]).toEqual({ path: '/work/my-project/.idleState/.gitignore', text: '*\n' });
    const stateFile = written[2];
    expect(stateFile?.path).toMatch(/^\/work\/my-project\/\.idleState\/\d{4}-\d{2}-\d{2}-\d{4}-abcdef12\.json$/);
    expect(JSON.parse(stateFile?.text ?? '')).toEqual(getExpectedStateFileContent());
    expect(stateFile?.text).not.toContain('I ran the turn-done script.');
    expect(stateFile?.text).not.toContain('an old reply');
}

async function launchStateTurnAfterIdleTime($: Engine, clock: TestClock, submitted: string[]) {
    await $.classic.Stop(STOP_EVENT);
    await $.turn.complete(ANSWER);
    expect(submitted).toEqual([]);
    await clock.advance(IDLE_MS);
    expect(submitted).toHaveLength(1);
    expect(submitted[0]).toContain(TEMPLATE_TEXT);
    await $.turn.start({ text: submitted[0]!, turnId: 't2' });
}

async function assertIdleChatWritesStateFileThenDropsPrompts($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, createIdleChatMessagesGetter(recorded.submitted), getProcessResultWithServer);

    await launchStateTurnAfterIdleTime($, clock, recorded.submitted);
    await $.turn.complete({ ...ANSWER, answer: 'I ran the turn-done script.' });
    assertWrittenFilesHoldMarkerIgnoreFileAndState(recorded.written);
    await clock.settle();
    expect(recorded.commands).toEqual(['exit']);

    const result = await $.prompt.submit({ text: 'hello again', wait: false, origin: { kind: 'composer' } });
    expect(result.drop).toBeDefined();
}

test('idle chat writes a state file, exits, then drops prompts', assertIdleChatWritesStateFileThenDropsPrompts);
