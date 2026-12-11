import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { filterDebugLines, findDebugLine, getCallIds, getDebugLineKinds, getDebugOffDispatchText, getDebugOnDispatchText, getReplyTexts, parseDebugLines, registerDebugLineWatch } from './debugLineStubs';
import { getTypedPrompt, setUpStubs } from './testStubs';

function getSampleLines() {
    return parseDebugLines([
        { stdin: '{ "kind": "model.request", "callId": "1" }' },
        { stdin: '{ "kind": "model.reply", "callId": "1", "reply": { "text": "no" } }' },
    ]);
}

// async function assertFindReturnsTheFirstLineOfAKind() {
//     expect(findDebugLine(getSampleLines(), 'model.reply')?.callId).toBe('1');
//     expect(findDebugLine(getSampleLines(), 'hook.input')).toBeUndefined();
// }

// async function assertFilterKeepsOnlyOneKind() {
//     expect(getDebugLineKinds(filterDebugLines(getSampleLines(), 'model.reply'))).toEqual(['model.reply']);
// }

// async function assertReplyTextsAndCallIdsAreListed() {
//     const replies = filterDebugLines(getSampleLines(), 'model.reply');
//     expect(getReplyTexts(replies)).toEqual(['no']);
//     expect(getCallIds(replies)).toEqual(['1']);
// }

// async function assertDispatchTextsSetDebugLogging() {
//     expect(JSON.parse(getDebugOnDispatchText()).debugLoggingEnabled).toBe(true);
//     expect(JSON.parse(getDebugOffDispatchText()).debugLoggingEnabled).toBe(false);
// }

async function assertWatchedProcessRunsAreRecorded($: Engine, on: On) {
    const runs = registerDebugLineWatch(on);
    setUpStubs(on, [], getDebugOnDispatchText());
    await $.prompt.submit(getTypedPrompt());
    expect(runs.length).toBeGreaterThan(0);
}

// test('test_find_returns_the_first_line_of_a_kind', assertFindReturnsTheFirstLineOfAKind);
// test('test_filter_keeps_only_one_kind', assertFilterKeepsOnlyOneKind);
// test('test_reply_texts_and_call_ids_are_listed', assertReplyTextsAndCallIdsAreListed);
// test('test_dispatch_texts_set_debug_logging', assertDispatchTextsSetDebugLogging);
test('test_watched_process_runs_are_recorded', assertWatchedProcessRunsAreRecorded);
