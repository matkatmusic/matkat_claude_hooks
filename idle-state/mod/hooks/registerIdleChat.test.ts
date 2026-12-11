import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import {
    getAnswer,
    createRecordedCalls,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import {
    getProcessResultWithServer,
    createIdleChatMessagesGetter,
    assertWrittenFilesHoldMarkerIgnoreFileAndState,
    launchStateTurnAfterIdleTime,
} from './registerIdleChatTestHelpers';

test('idle chat writes a state file, exits, then drops prompts', async ($: Engine, on: On) => {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, createIdleChatMessagesGetter(recorded.submitted), getProcessResultWithServer);

    await launchStateTurnAfterIdleTime($, clock, recorded.submitted);
    await $.turn.complete({ ...getAnswer(), answer: 'I ran the turn-done script.' });
    assertWrittenFilesHoldMarkerIgnoreFileAndState(recorded.written);
    await clock.settle();
    expect(recorded.commands).toEqual(['exit']);

    const result = await $.prompt.submit({ text: 'hello again', wait: false, origin: { kind: 'composer' } });
    expect(result.drop).toBeDefined();
});
