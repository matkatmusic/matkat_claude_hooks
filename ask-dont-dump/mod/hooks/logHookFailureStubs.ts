// test-helpers
import type { EngineInterface, HookFailure } from "claude-code";

interface FakeEngineRecords {
    fakeEngine: EngineInterface;
    fileWrites: { path: string; text: string }[];
    processRuns: { argv: string[]; stdin: string }[];
}

export function getDispatchPath(): string {
    return "/plug/../../dispatcher/dispatch.json";
}

export function getUserDispatchPath(): string {
    return "/plug/../../dispatcher/user-dispatch.json";
}

function createFakeFileSystem(files: Record<string, string>, fileWrites: { path: string; text: string }[]) {
    async function existsFile(path: string) {
        return path in files;
    }
    async function readFile(path: string) {
        return files[path];
    }
    async function writeFile(path: string, text: string) {
        fileWrites.push({ path, text });
        files[path] = text;
    }
    return { exists: existsFile, read: readFile, write: writeFile };
}

function createFakeProcess(processRuns: { argv: string[]; stdin: string }[], processExitCode: number) {
    async function executeProcess(argv: string[], init: { stdin: string }) {
        processRuns.push({ argv, stdin: init.stdin });
        return { exitCode: processExitCode, stdout: "", stderr: "disk full" };
    }
    return { run: executeProcess };
}

function createFakeSessionAndClock() {
    async function getRoot() {
        return "/work/p";
    }
    async function getSessionId() {
        return "sess-9";
    }
    async function getNow() {
        return Date.UTC(2026, 0, 2, 3, 4, 5);
    }
    return { session: { root: getRoot, id: getSessionId }, clock: { now: getNow } };
}

export function createFakeEngine(files: Record<string, string>, processExitCode: number = 0): FakeEngineRecords {
    const fileWrites: { path: string; text: string }[] = [];
    const processRuns: { argv: string[]; stdin: string }[] = [];
    const fakeEngine = {
        fs: createFakeFileSystem(files, fileWrites),
        process: createFakeProcess(processRuns, processExitCode),
        ...createFakeSessionAndClock(),
        plugin: { name: "ask-dont-dump", root: "/plug" },
    } as unknown as EngineInterface;
    return { fakeEngine, fileWrites, processRuns };
}

export function createFailure(message: string | undefined): HookFailure {
    return { kind: "throw", message, budget: 1 };
}
