// test-helpers
import { expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface } from 'claude-code';
import {
    getAnswer,
    getIdleMs,
    getMarkerPathEnd,
    getNoProcessFoundResult,
    getStateObject,
    getStopEvent,
    getTemplateText,
    getAssistantMessage,
    getUserMessage,
} from './idleStateTestHelpers';
import { setUpClockAndEnv } from './sessionStubHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';

type TestClock = ReturnType<typeof setUpClockAndEnv>;

export function getProcessResultWithServer(_$: EngineInterface, e: { argv: string[] }) {
    const isServer = e.argv[2] === 'bun run server';
    if (isServer)
        return { value: { exitCode: 0, stdout: '123\n456\n', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    return { value: getNoProcessFoundResult() };
}

export function createIdleChatMessagesGetter(submitted: string[]) {
    function getMessages() {
        return {
            value: [
                getAssistantMessage('an old reply'),
                getUserMessage(`The idle-state plugin sent a message:\n${submitted[0]}`),
                getAssistantMessage(JSON.stringify(getStateObject())),
                getAssistantMessage(''),
                getAssistantMessage('I ran the turn-done script.'),
            ],
        };
    }
    return getMessages;
}

function getExpectedStateFileContent() {
    return {
        ...getStateObject(),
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

export function assertWrittenFilesHoldMarkerIgnoreFileAndState(written: RecordedCalls['written']) {
    expect(written).toHaveLength(3);
    expect(written[0]!.path.endsWith(getMarkerPathEnd())).toBe(true);
    expect(written[1]).toEqual({ path: '/work/my-project/.idleState/.gitignore', text: '*\n' });
    const stateFile = written[2];
    expect(stateFile?.path).toMatch(/^\/work\/my-project\/\.idleState\/\d{4}-\d{2}-\d{2}-\d{4}-abcdef12\.json$/);
    expect(JSON.parse(stateFile?.text ?? '')).toEqual(getExpectedStateFileContent());
    expect(stateFile?.text).not.toContain('I ran the turn-done script.');
    expect(stateFile?.text).not.toContain('an old reply');
}

export async function launchStateTurnAfterIdleTime($: Engine, clock: TestClock, submitted: string[]) {
    await $.classic.Stop(getStopEvent());
    await $.turn.complete(getAnswer());
    expect(submitted).toEqual([]);
    await clock.advance(getIdleMs());
    expect(submitted).toHaveLength(1);
    expect(submitted[0]).toContain(getTemplateText());
    await $.turn.start({ text: submitted[0]!, turnId: 't2' });
}
