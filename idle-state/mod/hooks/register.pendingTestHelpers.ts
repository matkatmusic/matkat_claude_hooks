// test-helpers
import { expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import {
    getMarkerPathEnd,
    getNoProcessFoundResult,
    getIdleMs,
    createRecordedCalls,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';

type TestClock = ReturnType<typeof setUpClockAndEnv>;

export function getNoMessages() {
    return { value: [] };
}

export async function executeReadTool($: Engine) {
    await $.tool.call({ tool: 'Read', file_path: '/a.md' });
}

export async function launchStateTurn($: Engine, clock: TestClock, recorded: RecordedCalls) {
    await clock.advance(getIdleMs());
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
}

export function setUpToolCountingChat(on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    const counter = { toolsRun: 0 };
    function countToolRun() {
        counter.toolsRun++;
        return { result: {}, text: 'ran' };
    }
    setSessionStubs(on, recorded, getNoMessages);
    on('tool.call', countToolRun);
    return { clock, recorded, counter };
}

export function createRemovedCommandAppender(removedCommands: string[][]) {
    function appendRemovedCommand(_$: EngineInterface, e: { argv: string[] }) {
        removedCommands.push(e.argv);
        return { value: getNoProcessFoundResult() };
    }
    return appendRemovedCommand;
}

export function assertMarkerRemovalCommandWasRun(removedCommands: string[][]) {
    expect(removedCommands).toHaveLength(1);
    expect(removedCommands[0]!.slice(0, 2)).toEqual(['rm', '-f']);
    expect(removedCommands[0]![2]!.endsWith(getMarkerPathEnd())).toBe(true);
}
