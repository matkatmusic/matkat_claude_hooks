import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import {
    getAnswer,
    getMarkerPathEnd,
    getStopEvent,
    createRecordedCalls,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import {
    getMessagesWithStateReply,
    getMessagesWithWrappedReply,
    createMessagesGetterWithUserTyping,
    getSessionEnd,
    executeStatePromptTurn,
} from './register.stateAbortTestHelpers';

test('aborted state turn writes no file and the next prompt is not dropped', async ($: Engine, on: On) => {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, getMessagesWithStateReply);

    await executeStatePromptTurn($, clock, recorded, { ...getAnswer(), isAborted: true });
    expect(recorded.written).toHaveLength(1);
    expect(recorded.written[0]!.path.endsWith(getMarkerPathEnd())).toBe(true);
    expect(recorded.commands).toEqual([]);

    const result = await $.prompt.submit({ text: 'hello again', wait: false, origin: { kind: 'composer' } });
    expect(result.drop).toBeUndefined();
});
test('user typing after the state prompt writes no file and does not parse the reply', async ($: Engine, on: On) => {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, createMessagesGetterWithUserTyping(recorded));

    await executeStatePromptTurn($, clock, recorded, getAnswer());
    expect(recorded.written).toHaveLength(1);
    expect(recorded.written[0]!.path.endsWith(getMarkerPathEnd())).toBe(true);
});
test('a reply wrapped in extra text writes no state file and does not exit', async ($: Engine, on: On) => {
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
});
test('session end after a state write stops dropping prompts', async ($: Engine, on: On) => {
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
});
