import { test, expect } from 'claude-code/testing';
import type { Hook } from 'claude-code';
import { getAnswer, registerContextWatch } from './contextTestHelpers';
import { getSessionIdResult, registerPaneHandlers, registerStopHooksOffMarkerHandlers, sendPrompt } from "./registerTestHelpers";

test('a /handoff-state prompt writes the stop-hooks-off marker and turn.complete removes it', async ($, on) => {
    registerContextWatch($, on, 10);
    const { markerWrites, removeCommands } = registerStopHooksOffMarkerHandlers(on);
    await sendPrompt($, '/handoff-state');
    expect(markerWrites).toHaveLength(1);
    expect(markerWrites[0]!.endsWith('/dispatcher/stop-hooks-off/sess-9')).toBe(true);
    expect(removeCommands).toEqual([]);
    await $.turn.complete(getAnswer());
    expect(removeCommands).toHaveLength(1);
    expect(removeCommands[0]!.slice(0, 2)).toEqual(['rm', '-f']);
    expect(removeCommands[0]![2]!.endsWith('/dispatcher/stop-hooks-off/sess-9')).toBe(true);
});

test('a /matkat-hooks:handoff-state prompt writes the stop-hooks-off marker', async ($, on) => {
    registerContextWatch($, on, 10);
    const { markerWrites } = registerStopHooksOffMarkerHandlers(on);
    await sendPrompt($, '/matkat-hooks:handoff-state');
    expect(markerWrites).toHaveLength(1);
});

test('a normal prompt writes no marker and its turn.complete removes none', async ($, on) => {
    registerContextWatch($, on, 10);
    const { markerWrites, removeCommands } = registerStopHooksOffMarkerHandlers(on);
    await sendPrompt($, 'fix the bug');
    await $.turn.complete(getAnswer());
    expect(markerWrites).toEqual([]);
    expect(removeCommands).toEqual([]);
});

test("turn.complete writes the context percent on the pane of the chat", async ($, on) => {
    const { context } = registerContextWatch($, on, 10);
    context.tmuxPane = "%7";
    const tmuxCommands: string[][] = [];
    registerPaneHandlers(on, tmuxCommands);
    await $.turn.complete(getAnswer());
    expect(tmuxCommands).toEqual([["tmux", "set-option", "-p", "-t", "%7", "@context_percent", "10"]]);
});

test('a context-exit hook that throws is logged under .claude_hooks/logs and the failure still stands', async ($, on) => {
    const writes: { path: string; text: string }[] = [];
    const storeFileWrite: Hook<'fs.write'> = (_$, e) => ({ value: void writes.push({ path: e.path, text: e.text }) });
    const getFixedValue = <T>(value: T) => () => ({ value });
    const getAnswerText: Hook<'turn.complete'> = (_$, e) => ({ text: e.answer });
    on('fs.exists', getFixedValue(false));
    on('fs.write', storeFileWrite);
    on('session.root', getFixedValue('/work/p'));
    on('session.id', getSessionIdResult);
    on('clock.now', getFixedValue(Date.UTC(2026, 0, 2, 3, 4, 5)));
    on('turn.complete', getAnswerText);

    await $.turn.complete(getAnswer());
    expect(writes).toEqual([{ path: '/work/p/.claude_hooks/logs/2026-01-02/context-exit.log', text: '2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: no implementation for fs.read\n' }]);
});
