// test-helpers
import { mock } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import {
    getNoProcessFoundResult,
    getStateObject,
    createRecordedCalls,
    getAssistantMessage,
    getUserMessage,
} from './idleStateTestHelpers';
import { setSessionStubs } from './sessionStubHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';

async function waitForHooksToFinish() {
    await new Promise(resolve => setTimeout(resolve, 50));
}

export function getExitCommand() {
    return { command: 'exit', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const;
}

function getNowValue() {
    return { value: Date.parse('2026-10-15T10:00:00') };
}

function createMessagesGetter(recorded: RecordedCalls, messagesOverride: { value: unknown[] | undefined }) {
    return function getMessages() {
        if (messagesOverride.value !== undefined)
            return { value: messagesOverride.value };
        return {
            value: [
                getUserMessage(`The idle-state plugin sent a message:\n${recorded.submitted[0]}`),
                getAssistantMessage(JSON.stringify(getStateObject())),
            ],
        };
    };
}

function createProcessRunEventAppender(events: string[]) {
    return function appendProcessRunEvent(_$: EngineInterface, e: { argv: string[] }) {
        const requestText = JSON.stringify(e);
        const isExitHookOutputLine = requestText.includes('hook.output') && requestText.includes('writeIdleStateBeforeExit');
        if (isExitHookOutputLine)
            events.push('debug-output');
        const isDebugWrite = e.argv[0] === 'sh';
        if (isDebugWrite)
            return { value: { ...getNoProcessFoundResult(), exitCode: 0 } };
        return { value: getNoProcessFoundResult() };
    };
}

function createTimerEventAppender(events: string[]) {
    return function appendTimerEvent() {
        events.push('clock.after');
        return { value: undefined };
    };
}

export function setUpExitRecording(on: On, dispatchText: string) {
    mock.env(on, { HOME: '/home/u' });
    on('clock.now', getNowValue);
    const clock = { settle: waitForHooksToFinish };
    const recorded = createRecordedCalls();
    const events: string[] = [];
    const messagesOverride: { value: unknown[] | undefined } = { value: undefined };
    const getMessages = createMessagesGetter(recorded, messagesOverride);
    setSessionStubs(on, recorded, getMessages, createProcessRunEventAppender(events), dispatchText);
    on('clock.after', createTimerEventAppender(events));
    return { clock, recorded, events, messagesOverride };
}
