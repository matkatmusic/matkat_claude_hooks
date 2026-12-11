import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import {
    getAnswer,
    getIdleMs,
    createRecordedCalls,
} from './idleStateTestHelpers';
import { setUpClockAndEnv } from './sessionStubHelpers';
import { setUpDisabledEventStubs } from './dispatchSettingsTestHelpers';

test('all events disabled in dispatch.json: the idle timer never starts and tools run', async ($: Engine, on: On) => {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    const getToolsRun = setUpDisabledEventStubs(on, recorded);
    await $.turn.complete(getAnswer());
    await clock.advance(getIdleMs());
    await $.tool.call({ tool: 'Read', file_path: '/a.md' });
    expect(recorded.submitted).toEqual([]);
    expect(getToolsRun()).toBe(1);
});
