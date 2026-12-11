// test-helpers
import type { On } from 'claude-code';
import { mock } from 'claude-code/testing';
import {
    type RecordedCalls,
    type StubEvent,
    type StubHandler,
    getDispatchAllOn,
    getNoProcessFoundResult,
    getStubOn,
    setFsStubs,
} from './idleStateTestHelpers';

type ProcessResultGetter = (_$: never, e: never) => unknown;

export function setUpClockAndEnv(on: On) {
    const clock = mock.clock(on, { now: Date.parse('2026-10-15T10:00:00') });
    mock.env(on, { HOME: '/home/u' });
    return clock;
}

export function getAnswerText(_$: unknown, e: StubEvent) {
    return { text: e.answer };
}

export function getNoProcessFound() {
    return { value: getNoProcessFoundResult() };
}

export function getTurnStartResult(_$: unknown, e: StubEvent) {
    return { turnId: e.turnId };
}

function createSubmittedAppender(recorded: RecordedCalls): StubHandler {
    function appendSubmitted(_$: unknown, e: StubEvent) {
        recorded.submitted.push(e.text);
        return { text: e.text };
    }
    return appendSubmitted;
}

export function setTurnStubs(on: On, recorded: RecordedCalls) {
    const stubOn = getStubOn(on);
    stubOn('turn.complete', getAnswerText);
    stubOn('turn.start', getTurnStartResult);
    stubOn('prompt.submit', createSubmittedAppender(recorded));
}

function getWorkRoot() {
    return { value: '/work/my-project' };
}

function getSessionId() {
    return { value: 'abcdef1234567890' };
}

function getEmptyStopResult() {
    return {};
}

function createWriteAppender(recorded: RecordedCalls): StubHandler {
    function appendWrite(_$: unknown, e: StubEvent) {
        recorded.written.push(e);
        return { value: undefined };
    }
    return appendWrite;
}

function createCommandAppender(recorded: RecordedCalls): StubHandler {
    function appendCommand(_$: unknown, e: StubEvent) {
        recorded.commands.push(e.command);
        return { text: '' };
    }
    return appendCommand;
}

function createJournalSuccessAnswerer(getProcessResult: ProcessResultGetter): StubHandler {
    function getProcessResultWithJournalSuccess(_$: unknown, e: StubEvent) {
        const isJournalScript = e.argv?.[0] === 'bun';
        if (isJournalScript)
            return { value: { ...getNoProcessFoundResult(), exitCode: 0 } };
        return (getProcessResult as StubHandler)(_$, e);
    }
    return getProcessResultWithJournalSuccess;
}

export function setSessionStubs(on: On, recorded: RecordedCalls, getMessages: () => unknown, getProcessResult: ProcessResultGetter = getNoProcessFound, dispatchText = getDispatchAllOn()) {
    const stubOn = getStubOn(on);
    stubOn('classic.Stop', getEmptyStopResult);
    stubOn('session.root', getWorkRoot);
    stubOn('session.id', getSessionId);
    stubOn('fs.write', createWriteAppender(recorded));
    stubOn('command.run', createCommandAppender(recorded));
    stubOn('process.run', createJournalSuccessAnswerer(getProcessResult));
    stubOn('session.messages', getMessages);
    setFsStubs(on, dispatchText);
    setTurnStubs(on, recorded);
}
