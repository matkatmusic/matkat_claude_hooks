import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import {
    getAnswer,
    getMarkerPathEnd,
    createRecordedCalls,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import {
    getNoMessages,
    executeReadTool,
    launchStateTurn,
    setUpToolCountingChat,
    createRemovedCommandAppender,
    assertMarkerRemovalCommandWasRun,
} from './register.pendingTestHelpers';

test('tools are denied while the state prompt is pending, then allowed again', async ($: Engine, on: On) => {
    const { clock, recorded, counter } = setUpToolCountingChat(on);

    await $.turn.complete(getAnswer());
    await executeReadTool($);
    expect(counter.toolsRun).toBe(1);

    await launchStateTurn($, clock, recorded);
    await executeReadTool($);
    expect(counter.toolsRun).toBe(1);

    await $.turn.complete({ ...getAnswer(), isAborted: true });
    await executeReadTool($);
    expect(counter.toolsRun).toBe(2);
});
test('the stop-hooks-off marker is written when the state prompt starts and removed when its turn ends', async ($: Engine, on: On) => {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    const removedCommands: string[][] = [];
    setSessionStubs(on, recorded, getNoMessages, createRemovedCommandAppender(removedCommands));

    await $.turn.complete(getAnswer());
    expect(recorded.written).toEqual([]);

    await launchStateTurn($, clock, recorded);
    expect(recorded.written).toHaveLength(1);
    expect(recorded.written[0]!.path.endsWith(getMarkerPathEnd())).toBe(true);
    expect(removedCommands).toEqual([]);

    await $.turn.complete({ ...getAnswer(), isAborted: true });
    assertMarkerRemovalCommandWasRun(removedCommands);
});
test('the stop-hooks-off marker is removed when the user takes over', async ($: Engine, on: On) => {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    const removedCommands: string[][] = [];
    setSessionStubs(on, recorded, getNoMessages, createRemovedCommandAppender(removedCommands));

    await $.turn.complete(getAnswer());
    await launchStateTurn($, clock, recorded);

    await $.prompt.submit({ text: 'never mind, do this instead', wait: false, origin: { kind: 'composer' } });
    assertMarkerRemovalCommandWasRun(removedCommands);
});
test('a user prompt during the state turn lets tools run again', async ($: Engine, on: On) => {
    const { clock, recorded, counter } = setUpToolCountingChat(on);

    await $.turn.complete(getAnswer());
    await launchStateTurn($, clock, recorded);
    await executeReadTool($);
    expect(counter.toolsRun).toBe(0);

    await $.prompt.submit({ text: 'never mind, do this instead', wait: false, origin: { kind: 'composer' } });
    await executeReadTool($);
    expect(counter.toolsRun).toBe(1);
});
