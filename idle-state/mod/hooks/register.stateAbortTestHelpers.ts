// test-helpers
import type { Engine } from 'claude-code/testing';
import type { EngineInterface } from 'claude-code';
import {
    getAnswer,
    getIdleMs,
    getStateObject,
    getAssistantMessage,
    getUserMessage,
} from './idleStateTestHelpers';
import { setUpClockAndEnv } from './sessionStubHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';

type TestClock = ReturnType<typeof setUpClockAndEnv>;
type TurnResult = Parameters<Engine['turn']['complete']>[0];

export function getMessagesWithStateReply() {
    return { value: [getAssistantMessage(JSON.stringify(getStateObject()))] };
}

export function getMessagesWithWrappedReply() {
    const wrappedReply = `Sure, here it is: ${JSON.stringify(getStateObject())} Hope that helps.`;
    return { value: [getAssistantMessage(wrappedReply)] };
}

export function createMessagesGetterWithUserTyping(recorded: RecordedCalls) {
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

export function getSessionEnd(_$: EngineInterface, e: { sessionId: string }) {
    return { sessionId: e.sessionId };
}

export async function executeStatePromptTurn($: Engine, clock: TestClock, recorded: RecordedCalls, stateTurnResult: TurnResult) {
    await $.turn.complete(getAnswer());
    await clock.advance(getIdleMs());
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
    await $.turn.complete(stateTurnResult);
    await clock.settle();
}
