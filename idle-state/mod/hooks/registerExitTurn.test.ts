import { test, expect } from 'claude-code/testing';
import { getIdleState } from './idleStateShared';
import { getDispatchAllOn } from './idleStateTestHelpers';
import { getExitCommand, setUpExitRecording } from './registerExitTestHelpers';
import {
    countToolRuns,
    sendStatePromptWhileOlderTurnRuns,
    assertStatePromptTurnsRunAfterOlderTurnEnds,
} from './registerExitTurnTestHelpers';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';

test('exit during a running turn waits for the state prompt turn before it writes the state file', async ($: Engine, on: On) => {
    // exit typed during a running turn: that turn ends first and must not consume the state write
    getIdleState().isWritingState = false;
    getIdleState().statePrompt = '';
    const recording = setUpExitRecording(on, getDispatchAllOn());
    const toolRuns = countToolRuns(on);

    const statePromptText = await sendStatePromptWhileOlderTurnRuns($, recording);
    await assertStatePromptTurnsRunAfterOlderTurnEnds($, recording, toolRuns, statePromptText);
});
test('a turn.start with other text does not start the state write', async ($: Engine, on: On) => {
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
});
test('a turn.start before any state prompt exists does not start the state write', async ($: Engine, on: On) => {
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
});
test('exit sends no state prompt after the main agent wrote a handoff state file', async ($: Engine, on: On) => {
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
});
test('exit sends the state prompt when a prompt follows the handoff state file', async ($: Engine, on: On) => {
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
});
