import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import {
    getAnswer,
    getIdleMs,
    getMarkerPathEnd,
    getStateObject,
    getStopEvent,
    createRecordedCalls,
    getAssistantMessage,
    getUserMessage,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';

type TestClock = ReturnType<typeof setUpClockAndEnv>;
type TurnResult = Parameters<Engine['turn']['complete']>[0];

function getMessagesWithStateReply() {
    return { value: [getAssistantMessage(JSON.stringify(getStateObject()))] };
}

function getMessagesWithWrappedReply() {
    const wrappedReply = `Sure, here it is: ${JSON.stringify(getStateObject())} Hope that helps.`;
    return { value: [getAssistantMessage(wrappedReply)] };
}

function createMessagesGetterWithUserTyping(recorded: RecordedCalls) {
    function getMessagesWithUserTyping() {
        return {
            value: [
                getUserMessage(`The idle-state plugin sent a message:\n${recorded.submitted[0]}`),
                getUserMessage('never mind, do this instead'),
                getAssistantMessage('You are right. Here is the answer.'),
            ],
        };
    }
    return getMessagesWithUserTyping;
}

function getSessionEnd(_$: EngineInterface, e: { sessionId: string }) {
    return { sessionId: e.sessionId };
}

async function executeStatePromptTurn($: Engine, clock: TestClock, recorded: RecordedCalls, stateTurnResult: TurnResult) {
    await $.turn.complete(getAnswer());
    await clock.advance(getIdleMs());
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
    await $.turn.complete(stateTurnResult);
    await clock.settle();
}

async function assertAbortedStateTurnWritesNoFile($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, getMessagesWithStateReply);

    await executeStatePromptTurn($, clock, recorded, { ...getAnswer(), isAborted: true });
    expect(recorded.written).toHaveLength(1);
    expect(recorded.written[0]!.path.endsWith(getMarkerPathEnd())).toBe(true);
    expect(recorded.commands).toEqual([]);

    const result = await $.prompt.submit({ text: 'hello again', wait: false, origin: { kind: 'composer' } });
    expect(result.drop).toBeUndefined();
}

async function assertUserTypingAfterStatePromptWritesNoFile($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, createMessagesGetterWithUserTyping(recorded));

    await executeStatePromptTurn($, clock, recorded, getAnswer());
    expect(recorded.written).toHaveLength(1);
    expect(recorded.written[0]!.path.endsWith(getMarkerPathEnd())).toBe(true);
}

async function assertWrappedReplyWritesNoStateFile($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, getMessagesWithWrappedReply);

    await executeStatePromptTurn($, clock, recorded, getAnswer());
    const writtenPaths: string[] = [];
    for (const file of recorded.written)
        writtenPaths.push(file.path);
    expect(writtenPaths[0]!.endsWith(getMarkerPathEnd())).toBe(true);
    expect(writtenPaths.slice(1)).toEqual(['/work/my-project/.idleState/.gitignore', '/work/my-project/.claude_hooks/logs/2026-10-15/idle-state.log']);
    expect(recorded.commands).toEqual([]);
}

async function assertSessionEndStopsDroppingPrompts($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, getMessagesWithStateReply);
    on('session.end', getSessionEnd);

    await $.classic.Stop(getStopEvent());
    await executeStatePromptTurn($, clock, recorded, getAnswer());
    const dropped = await $.prompt.submit({ text: 'before end', wait: false, origin: { kind: 'composer' } });
    expect(dropped.drop).toBeDefined();

    await $.session.end({ reason: 'resume', sessionId: 'abcdef1234567890', resume: { sessionId: 'abcdef1234567890' } } as never);
    const result = await $.prompt.submit({ text: 'hello again', wait: false, origin: { kind: 'composer' } });
    expect(result.drop).toBeUndefined();
}

test('aborted state turn writes no file and the next prompt is not dropped', assertAbortedStateTurnWritesNoFile);
test('user typing after the state prompt writes no file and does not parse the reply', assertUserTypingAfterStatePromptWritesNoFile);
test('a reply wrapped in extra text writes no state file and does not exit', assertWrappedReplyWritesNoStateFile);
test('session end after a state write stops dropping prompts', assertSessionEndStopsDroppingPrompts);
