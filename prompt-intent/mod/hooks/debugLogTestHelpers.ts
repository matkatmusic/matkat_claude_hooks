// test-helpers
import type { EngineInterface } from 'claude-code';
import { wrapNextForDebugLog } from './logHookFailure';

export interface LoggedLine { kind: string; input: unknown; passedToNext: unknown[]; returned: { second: unknown } }

export function createDebugSettingsText(debugLoggingEnabled: boolean): string {
    return `{ "debugLoggingEnabled": ${debugLoggingEnabled}, "enablements": {} }`;
}

export function listLineKinds(lines: LoggedLine[]): string[] {
    const kinds: string[] = [];
    for (const line of lines)
        kinds.push(line.kind);
    return kinds;
}

function createLineRecorder(lines: LoggedLine[]) {
    async function pushLine(_argv: string[], init: { stdin: string }) {
        lines.push(JSON.parse(init.stdin));
        return { exitCode: 0, stdout: '', stderr: '' };
    }
    return pushLine;
}

export function createFakeEngine(settingsText: string) {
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

export function createFakeNext() {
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

export async function executeWrappedHook($: EngineInterface, next: FakeNext) {
    const debugLog = await wrapNextForDebugLog($, 'twice', 'prompt.submit', { text: 'hi' }, next);
    const returned = await executeNextTwiceAndReadProperties({ text: 'hi' }, debugLog.next);
    await debugLog.finish(returned);
    return returned;
}
