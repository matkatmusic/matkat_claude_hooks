import { test, expect } from 'claude-code/testing';
import { getIdleState } from './idleStateShared';
import {
    getAnswer,
    getMarkerPathEnd,
    getDispatchAllOn,
    getStateObject,
    getStopEvent,
    getAssistantMessage,
    getUserMessage,
} from './idleStateTestHelpers';
import { getExitCommand, setUpExitRecording } from './registerExitTestHelpers';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';

type ExitRecording = ReturnType<typeof setUpExitRecording>;

function countToolRuns(on: On) {
    const toolRuns = { count: 0 };
    function countToolRun() {
        toolRuns.count++;
        return { result: {}, text: 'ran' };
    }
    on('tool.call', countToolRun);
    return toolRuns;
}

async function assertOlderTurnEndsWithoutStateWriteOrExit($: Engine, recording: ExitRecording, toolRuns: { count: number }) {
    // the older turn ends: no state file, no exit, tools still run
    recording.messagesOverride.value = [getUserMessage('a long running prompt'), getAssistantMessage('the long answer')];
    await $.turn.complete(getAnswer());
    await recording.clock.settle();
    expect(recording.recorded.commands).toEqual([]);
    expect(recording.recorded.written).toEqual([]);
    await $.tool.call({ tool: 'Read', file_path: '/a.md' });
    expect(toolRuns.count).toBe(1);
}

async function assertStatePromptTurnStartDeniesToolsAndWritesMarker($: Engine, recording: ExitRecording, toolRuns: { count: number }, statePromptText: string) {
    // the state prompt's turn starts: tools are denied and the marker is written
    await $.turn.start({ text: statePromptText, turnId: 't2' });
    await $.tool.call({ tool: 'Read', file_path: '/a.md' });
    expect(toolRuns.count).toBe(1);
    expect(recording.recorded.written).toHaveLength(1);
    expect(recording.recorded.written[0]!.path.endsWith(getMarkerPathEnd())).toBe(true);
}

async function assertStatePromptTurnEndWritesStateFileAndRunsExit($: Engine, recording: ExitRecording, statePromptText: string) {
    // the state prompt's turn ends: the state file is written and exit runs
    recording.messagesOverride.value = [getUserMessage(`The idle-state plugin sent a message:\n${statePromptText}`), getAssistantMessage(JSON.stringify(getStateObject()))];
    await $.turn.complete(getAnswer());
    await recording.clock.settle();
    expect(recording.recorded.written).toHaveLength(3);
    expect(recording.recorded.commands).toEqual(['exit']);
}

async function assertExitDuringRunningTurnWaitsForTheStatePromptTurn($: Engine, on: On) {
    // exit typed during a running turn: that turn ends first and must not consume the state write
    getIdleState().isWritingState = false;
    getIdleState().statePrompt = '';
    const recording = setUpExitRecording(on, getDispatchAllOn());
    const toolRuns = countToolRuns(on);

    await $.classic.Stop(getStopEvent());
    // exit queues the state prompt, and the older turn is still running
    await $.command.run(getExitCommand());
    await recording.clock.settle();
    expect(recording.recorded.submitted).toHaveLength(1);
    const statePromptText = recording.recorded.submitted[0]!;

    await assertOlderTurnEndsWithoutStateWriteOrExit($, recording, toolRuns);
    await assertStatePromptTurnStartDeniesToolsAndWritesMarker($, recording, toolRuns, statePromptText);
    await assertStatePromptTurnEndWritesStateFileAndRunsExit($, recording, statePromptText);
}

async function assertTurnStartWithOtherTextDoesNotStartStateWrite($: Engine, on: On) {
    // a turn that starts with other text leaves tools allowed and writes no marker
    getIdleState().isWritingState = false;
    getIdleState().statePrompt = '';
    const { clock, recorded } = setUpExitRecording(on, getDispatchAllOn());
    const toolRuns = countToolRuns(on);

    await $.command.run(getExitCommand());
    await clock.settle();
    await $.turn.start({ text: 'a normal user prompt', turnId: 't2' });
    await $.tool.call({ tool: 'Read', file_path: '/a.md' });
    expect(toolRuns.count).toBe(1);
    expect(recorded.written).toEqual([]);
}

async function assertTurnStartBeforeAnyStatePromptDoesNotStartStateWrite($: Engine, on: On) {
    // no state prompt exists yet: every text includes the empty prompt, so the turn must still be ignored
    getIdleState().isWritingState = false;
    getIdleState().statePrompt = '';
    const { clock, recorded } = setUpExitRecording(on, getDispatchAllOn());
    const toolRuns = countToolRuns(on);

    await $.turn.start({ text: 'a normal user prompt', turnId: 't1' });
    await clock.settle();
    await $.tool.call({ tool: 'Read', file_path: '/a.md' });
    expect(toolRuns.count).toBe(1);
    expect(recorded.written).toEqual([]);
}

async function assertExitSendsNoPromptAfterHandoffStateFileIsWritten($: Engine, on: On) {
    // the main agent writes a handoff state file, then the user exits: no state prompt is sent
    getIdleState().handoffStateFilePath = undefined;
    getIdleState().stateFilePath = undefined;
    getIdleState().isWritingState = false;
    const { clock, recorded, events } = setUpExitRecording(on, getDispatchAllOn());
    countToolRuns(on);

    await $.tool.call({ tool: 'Write', file_path: '/work/p/.idleState/2026-10-15-1000-abcdefgh.json', content: '{}' });
    await $.command.run(getExitCommand());
    await clock.settle();
    expect(events).toEqual([]);
    expect(recorded.submitted).toHaveLength(0);
}

async function assertExitSendsPromptWhenAPromptFollowsTheHandoffStateFile($: Engine, on: On) {
    // handoff file written, prompt submitted, then exit: the state prompt is sent
    getIdleState().handoffStateFilePath = undefined;
    getIdleState().stateFilePath = undefined;
    getIdleState().isWritingState = false;
    const { clock, recorded, events } = setUpExitRecording(on, getDispatchAllOn());
    countToolRuns(on);

    await $.tool.call({ tool: 'Write', file_path: '/work/p/.idleState/2026-10-15-1000-abcdefgh.json', content: '{}' });
    await $.prompt.submit({ text: 'do more work', wait: false, origin: { kind: 'composer' } });
    await $.command.run(getExitCommand());
    await clock.settle();
    expect(events).toEqual(['clock.after']);
    expect(recorded.submitted).toHaveLength(2);
}

test('exit during a running turn waits for the state prompt turn before it writes the state file', assertExitDuringRunningTurnWaitsForTheStatePromptTurn);
test('a turn.start with other text does not start the state write', assertTurnStartWithOtherTextDoesNotStartStateWrite);
test('a turn.start before any state prompt exists does not start the state write', assertTurnStartBeforeAnyStatePromptDoesNotStartStateWrite);
test('exit sends no state prompt after the main agent wrote a handoff state file', assertExitSendsNoPromptAfterHandoffStateFileIsWritten);
test('exit sends the state prompt when a prompt follows the handoff state file', assertExitSendsPromptWhenAPromptFollowsTheHandoffStateFile);
