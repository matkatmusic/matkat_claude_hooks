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

async function existsFakeFile(files: Record<string, string>, path: string) {
    return path in files;
}

async function readFakeFile(files: Record<string, string>, path: string) {
    return files[path];
}

async function writeFakeFile(files: Record<string, string>, fileWrites: FakeEngineRecords["fileWrites"], path: string, text: string) {
    fileWrites.push({ path, text });
    files[path] = text;
}

async function executeFakeProcess(processRuns: FakeEngineRecords["processRuns"], processExitCode: number, argv: string[], init: { stdin: string }) {
    processRuns.push({ argv, stdin: init.stdin });
    return { exitCode: processExitCode, stdout: "", stderr: "disk full" };
}

async function getFakeRoot() {
    return "/work/p";
}

async function getFakeSessionId() {
    return "sess-9";
}

async function getFakeNow() {
    return Date.UTC(2026, 0, 2, 3, 4, 5);
}

export function createFakeEngine(files: Record<string, string>, processExitCode: number = 0): FakeEngineRecords {
    const fileWrites: FakeEngineRecords["fileWrites"] = [];
    const processRuns: FakeEngineRecords["processRuns"] = [];
    const fakeEngine = {
        fs: { exists: existsFakeFile.bind(null, files), read: readFakeFile.bind(null, files), write: writeFakeFile.bind(null, files, fileWrites) },
        process: { run: executeFakeProcess.bind(null, processRuns, processExitCode) },
        session: { root: getFakeRoot, id: getFakeSessionId },
        clock: { now: getFakeNow },
        plugin: { name: "idle-state", root: "/plug" },
    } as unknown as EngineInterface;
    return { fakeEngine, fileWrites, processRuns };
}

export function createFailure(message: string | undefined): HookFailure {
    return { kind: "throw", message, budget: 1 };
}

export async function getEchoOfValue(e: { value: number }) {
    return { echo: e.value };
}

// export { getEchoOfValue as nextEchoingValue };
