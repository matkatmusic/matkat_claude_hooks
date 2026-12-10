import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getIdleState } from './idleStateShared';
import {
    getAnswer,
    getDispatchAllOff,
    getDispatchAllOn,
    getDispatchAllOnWithDebug,
    FsStubState,
    getStopEvent,
} from './idleStateTestHelpers';
import { getExitCommand, setUpExitRecording } from './registerExitTestHelpers';

async function assertExitDebugOutputLineIsWrittenBeforeTimerIsSet($: Engine, on: On) {
    // debug logging on: the hook.output debug line is written first, the timer is set after it
    const { clock, events } = setUpExitRecording(on, getDispatchAllOnWithDebug());

    await $.command.run(getExitCommand());
    await clock.settle();
    expect(events).toEqual(['debug-output', 'clock.after']);
}

async function assertExitSetsTimerAndSendsPromptWithDebugLoggingOff($: Engine, on: On) {
    // debug logging off: exit sets the timer once and the timer sends the state prompt
    const { clock, recorded, events } = setUpExitRecording(on, getDispatchAllOn());

    await $.command.run(getExitCommand());
    await clock.settle();
    expect(events).toEqual(['clock.after']);
    expect(recorded.submitted).toHaveLength(1);
}

async function assertExitSetsNoTimerWhenStateFileIsWritten($: Engine, on: On) {
    // exit starts the state write, the state file is written, the second exit sets no timer
    const { clock, recorded, events } = setUpExitRecording(on, getDispatchAllOn());

    await $.classic.Stop(getStopEvent());
    await $.command.run(getExitCommand());
    await clock.settle();
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
    await $.turn.complete(getAnswer());
    await clock.settle();
    expect(recorded.commands).toEqual(['exit']);
    expect(events).toEqual(['clock.after']);
    expect(recorded.submitted).toHaveLength(1);
}

async function assertExitSetsNoTimerWhenEventIsDisabled($: Engine, on: On) {
    // command.run disabled in dispatch.json: exit passes through, no timer, no prompt
    const { clock, recorded, events } = setUpExitRecording(on, getDispatchAllOff());

    await $.command.run(getExitCommand());
    await clock.settle();
    expect(events).toEqual([]);
    expect(recorded.submitted).toEqual([]);
    expect(recorded.commands).toEqual(['exit']);
}

async function assertExitRunsAtOnceWhenHandoffDoneMarkerExists($: Engine, on: On) {
    // the swap script wrote the handoff-done marker for this session: exit runs, no timer, no state prompt
    getIdleState().handoffStateFilePath = undefined;
    getIdleState().stateFilePath = undefined;
    getIdleState().isWritingState = false;
    const { clock, recorded, events } = setUpExitRecording(on, getDispatchAllOn());
    FsStubState.getInstance().existingFsPathEnds.push('/dispatcher/handoff-done/abcdef1234567890');

    await $.command.run(getExitCommand());
    await clock.settle();
    FsStubState.getInstance().existingFsPathEnds.length = 0;
    expect(recorded.commands).toEqual(['exit']);
    expect(events).toEqual([]);
    expect(recorded.submitted).toEqual([]);
}

async function assertExitWritesStateWhenNoHandoffDoneMarker($: Engine, on: On) {
    // no marker and no state file path: exit writes the idle-state file first, as before
    getIdleState().handoffStateFilePath = undefined;
    getIdleState().stateFilePath = undefined;
    getIdleState().isWritingState = false;
    const { clock } = setUpExitRecording(on, getDispatchAllOn());

    const returned = await $.command.run(getExitCommand());
    await clock.settle();
    expect(returned).toEqual({ text: 'Writing the idle-state file before exit.' });
}

test('exit runs at once when the handoff-done marker exists', assertExitRunsAtOnceWhenHandoffDoneMarkerExists);
test('exit writes the state file when no handoff-done marker exists', assertExitWritesStateWhenNoHandoffDoneMarker);
test('with debug logging on, exit writes the hook.output debug line before it sets the timer', assertExitDebugOutputLineIsWrittenBeforeTimerIsSet);
test('with debug logging off, exit sets the timer and sends the state prompt', assertExitSetsTimerAndSendsPromptWithDebugLoggingOff);
test('exit sets no timer once the state file is written', assertExitSetsNoTimerWhenStateFileIsWritten);
test('exit sets no timer when command.run is disabled', assertExitSetsNoTimerWhenEventIsDisabled);
