import type { EngineInterface } from 'claude-code';
import { NO_PROCESS_FOUND } from './idleStateTestHelpers';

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

type FakeState = ReturnType<typeof createFakeState>;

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

function getGitStatusResult(fake: FakeState, argv: string[]) {
    const isEmptyPathspec = argv[argv.length - 1] === '';
    if (isEmptyPathspec)
        return { ...NO_PROCESS_FOUND, exitCode: 128, stderr: 'fatal: empty string is not a valid pathspec' };
    const path = `${argv[2]}/${argv[argv.length - 1]}`;
    const isOutsideRepo = fake.gitOutsideRepoPaths.includes(path);
    if (isOutsideRepo)
        return { ...NO_PROCESS_FOUND, exitCode: 128, stderr: 'fatal: not a git repository (or any of the parent directories): .git' };
    const hasStatusLine = path in fake.gitStatusLines;
    if (hasStatusLine)
        return { ...NO_PROCESS_FOUND, exitCode: 0, stdout: fake.gitStatusLines[path]! };
    return { ...NO_PROCESS_FOUND, exitCode: 0 };
}

function getSuccessResult() {
    return { ...NO_PROCESS_FOUND, exitCode: 0 };
}

function getJournalScriptResult(fake: FakeState) {
    if (fake.journalScriptError === '')
        return getSuccessResult();
    return { ...NO_PROCESS_FOUND, exitCode: 1, stderr: fake.journalScriptError };
}

function getCustomTitleResult(fake: FakeState) {
    if (fake.customTitleLines === '')
        return NO_PROCESS_FOUND;
    return { ...NO_PROCESS_FOUND, exitCode: 0, stdout: fake.customTitleLines };
}

function getFoundPidsResult(fake: FakeState) {
    if (fake.foundPids === '')
        return NO_PROCESS_FOUND;
    return { ...NO_PROCESS_FOUND, exitCode: 0, stdout: fake.foundPids };
}

function getSearchProcessResult(fake: FakeState, argv: string[]) {
    const isCustomTitleSearch = argv[0] === 'rg';
    if (isCustomTitleSearch)
        return getCustomTitleResult(fake);
    const isGitStatus = argv[0] === 'git';
    if (isGitStatus)
        return getGitStatusResult(fake, argv);
    return getFoundPidsResult(fake);
}

function getProcessResult(fake: FakeState, argv: string[]) {
    fake.argvs.push(argv);
    const isKeyPush = argv[0] === 'python3';
    if (isKeyPush)
        return getSuccessResult();
    const isProofCheck = argv[1]?.endsWith('/checkJournalProofs.ts');
    if (isProofCheck)
        return getSuccessResult();
    const isJournalScript = argv[0] === 'bun';
    if (isJournalScript)
        return getJournalScriptResult(fake);
    return getSearchProcessResult(fake, argv);
}

function createFakeProcess(fake: FakeState) {
    async function runProcess(argv: string[]) {
        return getProcessResult(fake, argv);
    }
    return { run: runProcess };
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
