import { test, expect } from 'claude-code/testing';
import { getAnswer, getDispatchWithPercents, registerContextWatch } from './contextTestHelpers';

test('turn.complete disabled in dispatch.json shows no message', async ($, on) => {
    const { toasts } = registerContextWatch($, on, 85, '{ "debugLoggingEnabled": false, "enablements": { "context-exit": { "turn.complete": false } } }');
    await $.turn.complete(getAnswer());
    expect(toasts).toEqual([]);
});

test('percents in user-dispatch.json win over dispatch.json', async ($, on) => {
    const userText = '{ "enablements": {}, "values": { "context-exit": { "CLAUDE_HOOKS_CONTEXT_EXIT_WARNING_PERCENTS": "10,20" } } }';
    const { toasts } = registerContextWatch($, on, 12, getDispatchWithPercents(), userText);
    await $.turn.complete(getAnswer());
    expect(toasts).toHaveLength(1);
    expect(toasts[0]?.text).toContain('above 10%');
});

test('dispatch.json without the percents value shows no message', async ($, on) => {
    const { toasts } = registerContextWatch($, on, 31, '{ "debugLoggingEnabled": false, "enablements": { "context-exit": { "turn.complete": true } }, "values": {} }');
    await $.turn.complete(getAnswer());
    expect(toasts).toEqual([]);
});
