// test-helpers
import type { EngineInterface, HookFailure } from 'claude-code';

export interface DebugLine {
    time: string;
    source: string;
    hook: string;
    event: string;
    kind: string;
    input?: unknown;
    passedToNext?: unknown[];
    returned?: unknown;
}

export function getDispatchPath(): string {
    return '/p/../../dispatcher/dispatch.json';
}

export function getUserDispatchPath(): string {
    return '/p/../../dispatcher/user-dispatch.json';
}

export function getLogPath(hookName: string): string {
    return `/w/.claude_hooks/logs/2026-11-05/${hookName}.log`;
}

export function createFailure(kind: 'throw' | 'timeout', message: string | undefined): HookFailure {
    return { kind, message, budget: 0 };
}

export function createDebugFiles(isEnabled: boolean): Record<string, string> {
    return { [getDispatchPath()]: `{ "debugLoggingEnabled": ${isEnabled} }` };
}

function createFakeFileSystem(files: Record<string, string>) {
    async function existsFile(path: string) {
        return path in files;
    }
    async function readFile(path: string) {
        return files[path];
    }
    async function writeFile(path: string, text: string) {
        files[path] = text;
    }
    return { exists: existsFile, read: readFile, write: writeFile };
}

function createLineRecorder(lines: DebugLine[], exitCode: number) {
    async function pushLine(_argv: string[], init: { stdin: string }) {
        lines.push(JSON.parse(init.stdin));
        return { exitCode, stdout: '', stderr: '' };
    }
    return pushLine;
}

export function createFakeEngine(files: Record<string, string>, lines: DebugLine[], runExitCode = 0): EngineInterface {
    const fakeEngine = {
        plugin: { name: 'fake-mod', root: '/p' },
        fs: createFakeFileSystem(files),
        session: { root: async () => '/w', id: async () => 's1' },
        clock: { now: async () => Date.UTC(2026, 10, 5, 12, 0, 0) },
        process: { run: createLineRecorder(lines, runExitCode) },
    };
    return fakeEngine as unknown as EngineInterface;
}

export async function getSeenEvent(e: object): Promise<object> {
    return { ...e, seen: true };
}
