import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { ANSWER, DISPATCH_WITH_PERCENTS, registerContextWatch } from './contextTestHelpers';

async function assertTurnCompleteDisabledInDispatchShowsNoMessage($: Engine, on: On) {
    const { toasts } = registerContextWatch($, on, 85, '{ "debugLoggingEnabled": false, "enablements": { "context-exit": { "turn.complete": false } } }');
    await $.turn.complete(ANSWER);
    expect(toasts).toEqual([]);
}

async function assertPercentsInUserDispatchWinOverDispatch($: Engine, on: On) {
    const userText = '{ "enablements": {}, "values": { "context-exit": { "CLAUDE_HOOKS_CONTEXT_EXIT_WARNING_PERCENTS": "10,20" } } }';
    const { toasts } = registerContextWatch($, on, 12, DISPATCH_WITH_PERCENTS, userText);
    await $.turn.complete(ANSWER);
    expect(toasts).toHaveLength(1);
    expect(toasts[0]?.text).toContain('above 10%');
}

async function assertDispatchWithoutPercentsValueShowsNoMessage($: Engine, on: On) {
    const { toasts } = registerContextWatch($, on, 31, '{ "debugLoggingEnabled": false, "enablements": { "context-exit": { "turn.complete": true } }, "values": {} }');
    await $.turn.complete(ANSWER);
    expect(toasts).toEqual([]);
}

test('turn.complete disabled in dispatch.json shows no message', assertTurnCompleteDisabledInDispatchShowsNoMessage);

test('percents in user-dispatch.json win over dispatch.json', assertPercentsInUserDispatchWinOverDispatch);

test('dispatch.json without the percents value shows no message', assertDispatchWithoutPercentsValueShowsNoMessage);
