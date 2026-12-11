// test-helpers
import { expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import {
    getAnswer,
    getMarkerPathEnd,
    getStateObject,
    getStopEvent,
    getAssistantMessage,
    getUserMessage,
} from './idleStateTestHelpers';
import { getExitCommand, setUpExitRecording } from './registerExitTestHelpers';

type ExitRecording = ReturnType<typeof setUpExitRecording>;

export function countToolRuns(on: On) {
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

export async function sendStatePromptWhileOlderTurnRuns($: Engine, recording: ExitRecording) {
    await $.classic.Stop(getStopEvent());
    // exit queues the state prompt, and the older turn is still running
    await $.command.run(getExitCommand());
    await recording.clock.settle();
    expect(recording.recorded.submitted).toHaveLength(1);
    return recording.recorded.submitted[0]!;
}

export async function assertStatePromptTurnsRunAfterOlderTurnEnds($: Engine, recording: ExitRecording, toolRuns: { count: number }, statePromptText: string) {
    await assertOlderTurnEndsWithoutStateWriteOrExit($, recording, toolRuns);
    await assertStatePromptTurnStartDeniesToolsAndWritesMarker($, recording, toolRuns, statePromptText);
    await assertStatePromptTurnEndWritesStateFileAndRunsExit($, recording, statePromptText);
}
