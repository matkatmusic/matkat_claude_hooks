import { test, expect } from 'claude-code/testing';
import { getAnswer, getIdleMs, createRecordedCalls } from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import { getMessagesWithRunningProgram, createPgrepPatternAppender } from './registerPendingPgrepTestHelpers';

test('pgrep gets the program command with regex characters escaped', async ($, on) => {
    const clock = setUpClockAndEnv(on);
    const patterns: string[] = [];
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, getMessagesWithRunningProgram, createPgrepPatternAppender(patterns));

    await $.turn.complete(getAnswer());
    await clock.advance(getIdleMs());
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
    await $.turn.complete(getAnswer());
    await clock.settle();
    expect(patterns).toEqual(['node server\\.js --port=\\(80\\)']);
});
