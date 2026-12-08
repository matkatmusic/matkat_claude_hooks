import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import type { RecordedCalls } from './idleStateTestHelpers';
import {
    ANSWER,
    DISPATCH_ALL_OFF,
    IDLE_MS,
    createRecordedCalls,
    setFsStubs,
} from './idleStateTestHelpers';
import { setTurnStubs, setUpClockAndEnv } from './sessionStubHelpers';

function setUpDisabledEventStubs(on: On, recorded: RecordedCalls, countToolRun: () => { result: object; text: string }) {
    setFsStubs(on, DISPATCH_ALL_OFF);
    setTurnStubs(on, recorded);
    on('tool.call', countToolRun);
}

async function assertDisabledEventsNeverStartIdleTimer($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    let toolsRun = 0;
    function countToolRun() {
        toolsRun++;
        return { result: {}, text: 'ran' };
    }
    setUpDisabledEventStubs(on, recorded, countToolRun);
    await $.turn.complete(ANSWER);
    await clock.advance(IDLE_MS);
    await $.tool.call({ tool: 'Read', file_path: '/a.md' });
    expect(recorded.submitted).toEqual([]);
    expect(toolsRun).toBe(1);
}

test('all events disabled in dispatch.json: the idle timer never starts and tools run', assertDisabledEventsNeverStartIdleTimer);
