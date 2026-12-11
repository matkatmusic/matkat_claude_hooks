import { test, expect } from 'claude-code/testing';
import { createRecordedCalls } from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import { getNoMessages, getMarkedHandoffPath, setUpHandoffPathMarker } from './stateGuardsTestHelpers';

test('tool.call throws a clear error for a Write call with no file_path', async ($, on) => {
    // Setup: the idle-state mod is loaded with the usual fake engine stubs.
    setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, getNoMessages);
    function getRanToolResult() {
        return { result: {}, text: 'ran' };
    }
    on('tool.call', getRanToolResult);

    // Action: a model sends a Write call with `path` and `file_content` and no `file_path`.
    await $.tool.call({ tool: 'Write', path: '/x/a.ts', file_content: 'x' } as never);

    // Verification: the engine skips a throwing hook and the mod logs the thrown message in its failure log.
    const failureLog = recorded.written[recorded.written.length - 1];
    expect(failureLog?.path).toMatch(/\/idle-state\.log$/);
    expect(failureLog?.text).toMatch(/event=tool\.call throw: idle-state: Write call has no file_path\n$/);
});

test('tool.call denies a Write to a handoff path other than the marker path', async ($, on) => {
    // Setup: the marker names one handoff path.
    const toolRuns = setUpHandoffPathMarker(on, true);

    // Action: a model writes a handoff file to a different .idleState path.
    const returned = await $.tool.call({ tool: 'Write', file_path: '/work/p/.idleState/wrong.json', content: '{}' });

    // Verification: the call is denied with the marker path, and no later handler runs.
    expect(JSON.stringify(returned)).toContain(getMarkedHandoffPath());
    expect(toolRuns.count).toBe(0);
});

test('tool.call saves no handoff path for a denied Write', async ($, on) => {
    // Setup: the marker names one handoff path.
    setUpHandoffPathMarker(on, true);

    // Action: a model writes a handoff file to a different path, then the user exits.
    await $.tool.call({ tool: 'Write', file_path: '/work/p/.idleState/wrong.json', content: '{}' });
    const returned = await $.command.run({ command: 'exit', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } });

    // Verification: the mod saved no handoff path, so exit still asks for the idle-state file.
    expect(returned).toEqual({ text: 'Writing the idle-state file before exit.' });
});

test('tool.call lets a Write to exactly the marker path go through', async ($, on) => {
    // Setup: the marker names one handoff path.
    const toolRuns = setUpHandoffPathMarker(on, true);

    // Action: a model writes the handoff file to exactly that path.
    await $.tool.call({ tool: 'Write', file_path: getMarkedHandoffPath(), content: '{}' });

    // Verification: the call goes through.
    expect(toolRuns.count).toBe(1);
});

test('tool.call lets a Write to any handoff path go through when no marker exists', async ($, on) => {
    // Setup: no marker exists.
    const toolRuns = setUpHandoffPathMarker(on, false);

    // Action: a model writes a handoff file to any .idleState path.
    await $.tool.call({ tool: 'Write', file_path: '/work/p/.idleState/wrong.json', content: '{}' });

    // Verification: the call goes through.
    expect(toolRuns.count).toBe(1);
});

test('tool.call lets a Write outside the .idleState folder go through when a marker exists', async ($, on) => {
    // Setup: the marker names one handoff path.
    const toolRuns = setUpHandoffPathMarker(on, true);

    // Action: a model writes a json file outside any .idleState folder.
    await $.tool.call({ tool: 'Write', file_path: '/work/p/notes/other.json', content: '{}' });

    // Verification: the call goes through.
    expect(toolRuns.count).toBe(1);
});
