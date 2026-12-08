import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { idleState } from './idleStateShared';
import {
    ANSWER,
    DISPATCH_ALL_OFF,
    DISPATCH_ALL_ON,
    DISPATCH_ALL_ON_WITH_DEBUG,
    existingFsPathEnds,
    STOP_EVENT,
} from './idleStateTestHelpers';
import { getExitCommand, setUpExitRecording } from './registerExitTestHelpers';

async function assertExitDebugOutputLineIsWrittenBeforeTimerIsSet($: Engine, on: On) {
    // debug logging on: the hook.output debug line is written first, the timer is set after it
    const { clock, events } = setUpExitRecording(on, DISPATCH_ALL_ON_WITH_DEBUG);

    await $.command.run(getExitCommand());
    await clock.settle();
    expect(events).toEqual(['debug-output', 'clock.after']);
}

async function assertExitSetsTimerAndSendsPromptWithDebugLoggingOff($: Engine, on: On) {
    // debug logging off: exit sets the timer once and the timer sends the state prompt
    const { clock, recorded, events } = setUpExitRecording(on, DISPATCH_ALL_ON);

    await $.command.run(getExitCommand());
    await clock.settle();
    expect(events).toEqual(['clock.after']);
    expect(recorded.submitted).toHaveLength(1);
}

async function assertExitSetsNoTimerWhenStateFileIsWritten($: Engine, on: On) {
    // exit starts the state write, the state file is written, the second exit sets no timer
    const { clock, recorded, events } = setUpExitRecording(on, DISPATCH_ALL_ON);

    await $.classic.Stop(STOP_EVENT);
    await $.command.run(getExitCommand());
    await clock.settle();
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
    await $.turn.complete(ANSWER);
    await clock.settle();
    expect(recorded.commands).toEqual(['exit']);
    expect(events).toEqual(['clock.after']);
    expect(recorded.submitted).toHaveLength(1);
}

async function assertExitSetsNoTimerWhenEventIsDisabled($: Engine, on: On) {
    // command.run disabled in dispatch.json: exit passes through, no timer, no prompt
    const { clock, recorded, events } = setUpExitRecording(on, DISPATCH_ALL_OFF);

    await $.command.run(getExitCommand());
    await clock.settle();
    expect(events).toEqual([]);
    expect(recorded.submitted).toEqual([]);
    expect(recorded.commands).toEqual(['exit']);
}

async function assertExitRunsAtOnceWhenHandoffDoneMarkerExists($: Engine, on: On) {
    // the swap script wrote the handoff-done marker for this session: exit runs, no timer, no state prompt
    idleState.handoffStateFilePath = undefined;
    idleState.stateFilePath = undefined;
    idleState.isWritingState = false;
    const { clock, recorded, events } = setUpExitRecording(on, DISPATCH_ALL_ON);
    existingFsPathEnds.push('/dispatcher/handoff-done/abcdef1234567890');

    await $.command.run(getExitCommand());
    await clock.settle();
    existingFsPathEnds.length = 0;
    expect(recorded.commands).toEqual(['exit']);
    expect(events).toEqual([]);
    expect(recorded.submitted).toEqual([]);
}

async function assertExitWritesStateWhenNoHandoffDoneMarker($: Engine, on: On) {
    // no marker and no state file path: exit writes the idle-state file first, as before
    idleState.handoffStateFilePath = undefined;
    idleState.stateFilePath = undefined;
    idleState.isWritingState = false;
    const { clock } = setUpExitRecording(on, DISPATCH_ALL_ON);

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
