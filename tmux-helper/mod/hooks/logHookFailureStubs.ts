// test-helpers
import type { EngineInterface, HookFailure } from 'claude-code';

interface FakeEngineOptions { files?: Record<string, string>; exitCode?: number }
interface ProcessCall { command: string[]; stdin: string }

function createFakeFileSystem(files: Map<string, string>) {
    async function existsFile(path: string) {
        return files.has(path);
    }
    async function readFile(path: string) {
        const text = files.get(path);
        if (text === undefined)
            throw new Error(`unexpected read of ${path}`);
        return text;
    }
    async function writeFile(path: string, text: string) {
        files.set(path, text);
    }
    return { exists: existsFile, read: readFile, write: writeFile };
}

function createFakeProcess(exitCode: number, processCalls: ProcessCall[]) {
    async function executeProcess(command: string[], runOptions: { stdin: string }) {
        processCalls.push({ command, stdin: runOptions.stdin });
        return { exitCode, stderr: 'process failed' };
    }
    return { run: executeProcess };
}

async function getFakeRoot() {
    return '/work/p';
}

async function getFakeSessionId() {
    return 'sess-9';
}

async function getFakeNow() {
    return Date.UTC(2026, 0, 2, 3, 4, 5);
}

export function createFakeEngine(options: FakeEngineOptions = {}) {
    const files = new Map(Object.entries(options.files ?? {}));
    const processCalls: ProcessCall[] = [];
    const engine = {
        plugin: { name: 'demo-plugin', root: '/plug' },
        session: { root: getFakeRoot, id: getFakeSessionId },
        clock: { now: getFakeNow },
        fs: createFakeFileSystem(files),
        process: createFakeProcess(options.exitCode ?? 0, processCalls),
    } as unknown as EngineInterface;
    return { engine, files, processCalls };
}

export function getFailure(message?: string): HookFailure {
    return { kind: 'throw', message, budget: 0 } as HookFailure;
}

export function getDispatcherPath(fileName: string): string {
    return `/plug/../../dispatcher/${fileName}`;
}

export async function getUnusedNext(e: string): Promise<string> {
    return e;
}
