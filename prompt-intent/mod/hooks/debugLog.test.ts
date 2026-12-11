import { test, expect } from 'claude-code/testing';
import { wrapNextForDebugLog } from './logHookFailure';
import { createDebugSettingsText, createFakeEngine, createFakeNext, executeWrappedHook, listLineKinds } from './debugLogTestHelpers';

test('test_a_missing_debug_key_throws_and_names_the_key', async () => {
    const { $ } = createFakeEngine('{ "enablements": {} }');
    await expect(wrapNextForDebugLog($, 'same', 'prompt.submit', { text: 'hi' }, createFakeNext())).rejects.toThrow('debugLoggingEnabled');
});

test('test_wrapped_next_keeps_origin_event_and_called', async () => {
    const { $ } = createFakeEngine(createDebugSettingsText(true));
    const returned = await executeWrappedHook($, createFakeNext());
    expect(returned.origin).toEqual({ kind: 'plugin', name: 'other' });
    expect(returned.event).toBe('prompt.submit');
    expect(returned.called).toBe(true);
    expect(returned.second).toEqual({ text: 'again', seen: true });
});

test('test_every_next_call_is_logged_as_passed_to_next', async () => {
    const { $, lines } = createFakeEngine(createDebugSettingsText(true));
    await executeWrappedHook($, createFakeNext());
    expect(listLineKinds(lines)).toEqual(['hook.input', 'hook.output']);
    const [inputLine, outputLine] = lines;
    if (inputLine === undefined)
        throw new Error('the hook.input line is missing');
    if (outputLine === undefined)
        throw new Error('the hook.output line is missing');
    expect(inputLine.input).toEqual({ text: 'hi' });
    expect(outputLine.passedToNext).toEqual([{ text: 'hi' }, { text: 'again' }]);
    expect(outputLine.returned.second).toEqual({ text: 'again', seen: true });
});

test('test_debug_off_hands_back_the_original_next_and_logs_nothing', async () => {
    const { $, lines } = createFakeEngine(createDebugSettingsText(false));
    const next = createFakeNext();
    const debugLog = await wrapNextForDebugLog($, 'same', 'prompt.submit', { text: 'hi' }, next);
    await debugLog.finish('done');
    expect(debugLog.next).toBe(next);
    expect(lines).toHaveLength(0);
});
