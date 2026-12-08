import { test, expect } from 'claude-code/testing';
import type { EngineInterface } from 'claude-code';
import { wrapNextForDebugLog } from './logHookFailure';

interface LoggedLine { kind: string; input: unknown; passedToNext: unknown[]; returned: { second: unknown } }

function createDebugSettingsText(debugLoggingEnabled: boolean): string {
    return `{ "debugLoggingEnabled": ${debugLoggingEnabled}, "enablements": {} }`;
}

function createLineRecorder(lines: LoggedLine[]) {
    async function recordLine(_argv: string[], init: { stdin: string }) {
        lines.push(JSON.parse(init.stdin));
        return { exitCode: 0, stdout: '', stderr: '' };
    }
    return recordLine;
}

function createFakeEngine(settingsText: string) {
    const lines: LoggedLine[] = [];
    const fakeEngine = {
        plugin: { name: 'fake-mod', root: '/p' },
        fs: { exists: async () => false, read: async () => settingsText },
        session: { root: async () => '/w', id: async () => 's1' },
        clock: { now: async () => 0 },
        process: { run: createLineRecorder(lines) },
    };
    return { $: fakeEngine as unknown as EngineInterface, lines };
}

function createFakeNext() {
    async function getSeenEvent(e: object): Promise<object> {
        return { ...e, seen: true };
    }
    return Object.assign(getSeenEvent, { origin: { kind: 'plugin', name: 'other' }, event: 'prompt.submit', called: true });
}

type FakeNext = ReturnType<typeof createFakeNext>;

async function executeNextTwiceAndReadProperties(e: object, next: FakeNext) {
    const first = await next(e);
    const second = await next({ text: 'again' });
    return { origin: next.origin, event: next.event, called: next.called, first, second };
}

async function executeWrappedHook($: EngineInterface, next: FakeNext) {
    const debugLog = await wrapNextForDebugLog($, 'twice', 'prompt.submit', { text: 'hi' }, next);
    const returned = await executeNextTwiceAndReadProperties({ text: 'hi' }, debugLog.next);
    await debugLog.finish(returned);
    return returned;
}

function listLineKinds(lines: LoggedLine[]): string[] {
    const kinds: string[] = [];
    for (const line of lines)
        kinds.push(line.kind);
    return kinds;
}

async function assertWrappedNextKeepsItsProperties() {
    const { $ } = createFakeEngine(createDebugSettingsText(true));
    const returned = await executeWrappedHook($, createFakeNext());
    expect(returned.origin).toEqual({ kind: 'plugin', name: 'other' });
    expect(returned.event).toBe('prompt.submit');
    expect(returned.called).toBe(true);
    expect(returned.second).toEqual({ text: 'again', seen: true });
}

async function assertEveryNextCallIsLogged() {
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
}

async function assertOffHandsBackTheOriginalNextAndLogsNothing() {
    const { $, lines } = createFakeEngine(createDebugSettingsText(false));
    const next = createFakeNext();
    const debugLog = await wrapNextForDebugLog($, 'same', 'prompt.submit', { text: 'hi' }, next);
    await debugLog.finish('done');
    expect(debugLog.next).toBe(next);
    expect(lines).toHaveLength(0);
}

async function assertMissingDebugKeyThrowsAndNamesTheKey() {
    const { $ } = createFakeEngine('{ "enablements": {} }');
    await expect(wrapNextForDebugLog($, 'same', 'prompt.submit', { text: 'hi' }, createFakeNext())).rejects.toThrow('debugLoggingEnabled');
}

test('test_a_missing_debug_key_throws_and_names_the_key', assertMissingDebugKeyThrowsAndNamesTheKey);
test('test_wrapped_next_keeps_origin_event_and_called', assertWrappedNextKeepsItsProperties);
test('test_every_next_call_is_logged_as_passed_to_next', assertEveryNextCallIsLogged);
test('test_debug_off_hands_back_the_original_next_and_logs_nothing', assertOffHandsBackTheOriginalNextAndLogsNothing);
