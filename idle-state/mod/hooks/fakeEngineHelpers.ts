// test-helpers
import type { EngineInterface } from 'claude-code';
import { createFakeProcess } from './fakeProcessHelpers';

function createFakeSettings() {
    return {
        nowMs: Date.parse('2026-10-15T10:00:00'),
        foundPids: '',
        submitFailure: '',
        gitStatusLines: {} as Record<string, string>,
        gitOutsideRepoPaths: [] as string[],
        existingPaths: [] as string[],
        existingFiles: [] as string[],
        customTitleLines: '',
        journalScriptError: '',
    };
}

function createFakeRecordings() {
    return {
        written: [] as { path: string; text: string }[],
        timers: [] as { ms: number; run: () => unknown }[],
        commands: [] as string[],
        submitted: [] as string[],
        argvs: [] as string[][],
    };
}

function createFakeState() {
    return { ...createFakeSettings(), ...createFakeRecordings() };
}

export type FakeState = ReturnType<typeof createFakeState>;

function createFakeClock(fake: FakeState) {
    async function getNow() {
        return fake.nowMs;
    }
    function appendTimer(ms: number, run: () => unknown) {
        fake.timers.push({ ms, run });
        return { cancel() {} };
    }
    return { now: getNow, after: appendTimer };
}

function createFakeFileWriting(fake: FakeState) {
    async function readTemplate() {
        return 'TEMPLATE';
    }
    async function appendWrite(path: string, text: string) {
        fake.written.push({ path, text });
    }
    return { read: readTemplate, write: appendWrite };
}

function createFakeFileChecking(fake: FakeState) {
    async function getFileExists(path: string) {
        return fake.existingPaths.includes(path);
    }
    async function getFileStat(path: string) {
        const isFile = fake.existingFiles.includes(path);
        return { kind: isFile ? 'file' : 'dir' };
    }
    return { exists: getFileExists, stat: getFileStat };
}

function createFakePrompt(fake: FakeState) {
    async function appendSubmitted(arg: { text: string }) {
        if (fake.submitFailure !== '')
            throw new Error(fake.submitFailure);
        fake.submitted.push(arg.text);
    }
    return { submit: appendSubmitted };
}

function createFakeCommand(fake: FakeState) {
    async function appendCommand(arg: { command: string }) {
        fake.commands.push(arg.command);
    }
    return { run: appendCommand };
}

function createFakeSession(messages: unknown[]) {
    async function getMessages() {
        return messages;
    }
    async function getRoot() {
        return '/work/p';
    }
    async function getSessionId() {
        return 'abcdef1234567890';
    }
    return { messages: getMessages, root: getRoot, id: getSessionId };
}

export function createFakeEngine(messages: unknown[]) {
    const fake = createFakeState();
    const engine = {
        plugin: { root: '/plugin' },
        clock: createFakeClock(fake),
        fs: { ...createFakeFileWriting(fake), ...createFakeFileChecking(fake) },
        prompt: createFakePrompt(fake),
        command: createFakeCommand(fake),
        session: createFakeSession(messages),
        process: createFakeProcess(fake),
    } as unknown as EngineInterface;
    return { fake, engine };
}
