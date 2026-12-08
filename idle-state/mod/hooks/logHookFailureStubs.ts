import type { EngineInterface, HookFailure } from "claude-code";

export interface FakeEngineRecords {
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

export function createFakeEngine(files: Record<string, string>, processExitCode: number = 0): FakeEngineRecords {
    const fileWrites: { path: string; text: string }[] = [];
    const processRuns: { argv: string[]; stdin: string }[] = [];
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
    async function runProcess(argv: string[], init: { stdin: string }) {
        processRuns.push({ argv, stdin: init.stdin });
        return { exitCode: processExitCode, stdout: "", stderr: "disk full" };
    }
    async function getRoot() {
        return "/work/p";
    }
    async function getSessionId() {
        return "sess-9";
    }
    async function getNow() {
        return Date.UTC(2026, 0, 2, 3, 4, 5);
    }
    const fakeEngine = {
        fs: { exists: existsFile, read: readFile, write: writeFile },
        process: { run: runProcess },
        session: { root: getRoot, id: getSessionId },
        clock: { now: getNow },
        plugin: { name: "idle-state", root: "/plug" },
    } as unknown as EngineInterface;
    return { fakeEngine, fileWrites, processRuns };
}

export function createFailure(message: string | undefined): HookFailure {
    return { kind: "throw", message, budget: 1 };
}

export async function nextEchoingValue(e: { value: number }) {
    return { echo: e.value };
}
