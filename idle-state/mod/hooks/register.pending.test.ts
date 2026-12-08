import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import {
    ANSWER,
    MARKER_PATH_END,
    NO_PROCESS_FOUND,
    IDLE_MS,
    createRecordedCalls,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';

type TestClock = ReturnType<typeof setUpClockAndEnv>;

function getNoMessages() {
    return { value: [] };
}

async function executeReadTool($: Engine) {
    await $.tool.call({ tool: 'Read', file_path: '/a.md' });
}

async function launchStateTurn($: Engine, clock: TestClock, recorded: RecordedCalls) {
    await clock.advance(IDLE_MS);
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
}

function setUpToolCountingChat(on: On) {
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

function createRemovedCommandAppender(removedCommands: string[][]) {
    function appendRemovedCommand(_$: EngineInterface, e: { argv: string[] }) {
        removedCommands.push(e.argv);
        return { value: NO_PROCESS_FOUND };
    }
    return appendRemovedCommand;
}

function assertMarkerRemovalCommandWasRun(removedCommands: string[][]) {
    expect(removedCommands).toHaveLength(1);
    expect(removedCommands[0]!.slice(0, 2)).toEqual(['rm', '-f']);
    expect(removedCommands[0]![2]!.endsWith(MARKER_PATH_END)).toBe(true);
}

async function assertToolsAreDeniedWhilePromptPending($: Engine, on: On) {
    const { clock, recorded, counter } = setUpToolCountingChat(on);

    await $.turn.complete(ANSWER);
    await executeReadTool($);
    expect(counter.toolsRun).toBe(1);

    await launchStateTurn($, clock, recorded);
    await executeReadTool($);
    expect(counter.toolsRun).toBe(1);

    await $.turn.complete({ ...ANSWER, isAborted: true });
    await executeReadTool($);
    expect(counter.toolsRun).toBe(2);
}

async function assertStopHooksOffMarkerIsWrittenThenRemoved($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    const removedCommands: string[][] = [];
    setSessionStubs(on, recorded, getNoMessages, createRemovedCommandAppender(removedCommands));

    await $.turn.complete(ANSWER);
    expect(recorded.written).toEqual([]);

    await launchStateTurn($, clock, recorded);
    expect(recorded.written).toHaveLength(1);
    expect(recorded.written[0]!.path.endsWith(MARKER_PATH_END)).toBe(true);
    expect(removedCommands).toEqual([]);

    await $.turn.complete({ ...ANSWER, isAborted: true });
    assertMarkerRemovalCommandWasRun(removedCommands);
}

async function assertStopHooksOffMarkerIsRemovedWhenUserTakesOver($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    const removedCommands: string[][] = [];
    setSessionStubs(on, recorded, getNoMessages, createRemovedCommandAppender(removedCommands));

    await $.turn.complete(ANSWER);
    await launchStateTurn($, clock, recorded);

    await $.prompt.submit({ text: 'never mind, do this instead', wait: false, origin: { kind: 'composer' } });
    assertMarkerRemovalCommandWasRun(removedCommands);
}

async function assertUserPromptLetsToolsRunAgain($: Engine, on: On) {
    const { clock, recorded, counter } = setUpToolCountingChat(on);

    await $.turn.complete(ANSWER);
    await launchStateTurn($, clock, recorded);
    await executeReadTool($);
    expect(counter.toolsRun).toBe(0);

    await $.prompt.submit({ text: 'never mind, do this instead', wait: false, origin: { kind: 'composer' } });
    await executeReadTool($);
    expect(counter.toolsRun).toBe(1);
}

test('tools are denied while the state prompt is pending, then allowed again', assertToolsAreDeniedWhilePromptPending);
test('the stop-hooks-off marker is written when the state prompt starts and removed when its turn ends', assertStopHooksOffMarkerIsWrittenThenRemoved);
test('the stop-hooks-off marker is removed when the user takes over', assertStopHooksOffMarkerIsRemovedWhenUserTakesOver);
test('a user prompt during the state turn lets tools run again', assertUserPromptLetsToolsRunAgain);
