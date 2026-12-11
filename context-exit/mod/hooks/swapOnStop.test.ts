import { test, expect } from 'claude-code/testing';
import { listCommandsRunWith, getStopEvent, registerSwapWatch } from './swapTestHelpers';
import { createSwapWatcherWithFailedMarker } from './swapOnStopTestHelpers';

test('a Stop above the swap percent in a team chat starts the swap script once', async ($, on) => {
    const { swapCommands } = registerSwapWatch($, on, 'team a');
    await $.classic.Stop(getStopEvent());
    expect(swapCommands).toHaveLength(1);
    expect(swapCommands[0]!.slice(0, 3)).toEqual(['tmux', 'run-shell', '-b']);
    expect(swapCommands[0]![3]).toContain('swapChat.ts');
    expect(swapCommands[0]![3]).toContain('team a orchestrator 1');
});

test('the swap command passes the session id as the fourth argument of swapFailed.ts', async ($, on) => {
    const { swapCommands } = registerSwapWatch($, on, 'team a');
    await $.classic.Stop(getStopEvent());
    expect(swapCommands[0]![3]).toContain("swapFailed.ts 'team a' 'orchestrator' 'team a orchestrator 1' 'sess-9'");
});

test('a second Stop above the swap percent starts no second swap', async ($, on) => {
    const { swapCommands } = registerSwapWatch($, on, 'team a');
    await $.classic.Stop(getStopEvent());
    await $.classic.Stop(getStopEvent());
    expect(swapCommands).toHaveLength(1);
});

test('a Stop after a failed swap starts the swap script again', async ($, on) => {
    const { runCommands, swapFailedMarker } = createSwapWatcherWithFailedMarker(on, 'team a');
    await $.classic.Stop(getStopEvent());
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(1);
    swapFailedMarker.exists = true;
    await $.classic.Stop(getStopEvent());
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(2);
});

test('a Stop after a failed swap removes the swap-failed marker', async ($, on) => {
    const { runCommands, swapFailedMarker } = createSwapWatcherWithFailedMarker(on, 'team a');
    await $.classic.Stop(getStopEvent());
    swapFailedMarker.exists = true;
    await $.classic.Stop(getStopEvent());
    const removeCommands = listCommandsRunWith(runCommands, 'rm');
    expect(removeCommands).toHaveLength(1);
    expect(removeCommands[0]![1]).toContain('/swap-failed/');
    expect(removeCommands[0]![1]!.endsWith('/swap-failed/sess-9')).toBe(true);
});

test('a Stop with no team name starts no swap', async ($, on) => {
    const { swapCommands } = registerSwapWatch($, on, undefined);
    await $.classic.Stop(getStopEvent());
    expect(swapCommands).toEqual([]);
});
