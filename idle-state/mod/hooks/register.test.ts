import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import {
    ANSWER,
    IDLE_MS,
    MARKER_PATH_END,
    NO_PROCESS_FOUND,
    STATE_OBJECT,
    STOP_EVENT,
    TEMPLATE_TEXT,
    createRecordedCalls,
    getAssistantMessage,
    getUserMessage,
    setSessionStubs,
    setUpClockAndEnv,
} from './idleStateTestHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';
import { getExitCommand } from './registerExitTestHelpers';

type TestClock = ReturnType<typeof setUpClockAndEnv>;
interface FileWrite { path: string; text: string }

function getNoFileExists() {
    return { value: false };
}

function getCwdFromStart(_$: EngineInterface, e: { cwd: string }) {
    return { cwd: e.cwd };
}

function createWriteAppender(writes: FileWrite[]) {
    function appendWrite(_$: EngineInterface, e: FileWrite) {
        writes.push(e);
        return { value: undefined };
    }
    return appendWrite;
}

function getWorkRoot() {
    return { value: '/work/p' };
}

function getSessionId() {
    return { value: 'sess-9' };
}

function getNowValue() {
    return { value: Date.UTC(2026, 0, 2, 3, 4, 5) };
}

async function assertThrowingHookIsLoggedUnderClaudeHooksLogs($: Engine, on: On) {
    const writes: FileWrite[] = [];
    on('fs.exists', getNoFileExists);
    on('session.start', getCwdFromStart);
    on('fs.write', createWriteAppender(writes));
    on('session.root', getWorkRoot);
    on('session.id', getSessionId);
    on('clock.now', getNowValue);

    await $.session.start({ cwd: '/work/p', surface: null, isInteractive: false });
    expect(writes).toEqual([{ path: '/work/p/.claude_hooks/logs/2026-01-02/idle-state.log', text: '2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: no implementation for fs.read\n' }]);
}

function getProcessResultWithServer(_$: EngineInterface, e: { argv: string[] }) {
    const isServer = e.argv[2] === 'bun run server';
    if (isServer)
        return { value: { exitCode: 0, stdout: '123\n456\n', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    return { value: NO_PROCESS_FOUND };
}

function createIdleChatMessagesGetter(submitted: string[]) {
    function getMessages() {
        return {
            value: [
                getAssistantMessage('an old reply'),
                getUserMessage(`The idle-state plugin sent a message:\n${submitted[0]}`),
                getAssistantMessage(JSON.stringify(STATE_OBJECT)),
                getAssistantMessage(''),
                getAssistantMessage('I ran the turn-done script.'),
            ],
        };
    }
    return getMessages;
}

function createStatePromptMessagesGetter(submitted: string[]) {
    function getMessages() {
        return {
            value: [
                getUserMessage(`The idle-state plugin sent a message:\n${submitted[0]}`),
                getAssistantMessage(JSON.stringify(STATE_OBJECT)),
            ],
        };
    }
    return getMessages;
}

function getExpectedStateFileContent() {
    return {
        ...STATE_OBJECT,
        customTitle: null,
        sessionId: 'abcdef1234567890',
        createdTasks: [],
        finishedTasks: [],
        runningPrograms: [
            { command: 'bun run server', purpose: 'serves the app', pids: [123, 456], isRunning: true },
            { command: 'bun run watcher', purpose: 'watches files', pids: [], isRunning: false },
        ],
    };
}

function assertWrittenFilesHoldMarkerIgnoreFileAndState(written: RecordedCalls['written']) {
    expect(written).toHaveLength(3);
    expect(written[0]!.path.endsWith(MARKER_PATH_END)).toBe(true);
    expect(written[1]).toEqual({ path: '/work/my-project/.idleState/.gitignore', text: '*\n' });
    const stateFile = written[2];
    expect(stateFile?.path).toMatch(/^\/work\/my-project\/\.idleState\/\d{4}-\d{2}-\d{2}-\d{4}-abcdef12\.json$/);
    expect(JSON.parse(stateFile?.text ?? '')).toEqual(getExpectedStateFileContent());
    expect(stateFile?.text).not.toContain('I ran the turn-done script.');
    expect(stateFile?.text).not.toContain('an old reply');
}

async function startStateTurnAfterIdleTime($: Engine, clock: TestClock, submitted: string[]) {
    await $.classic.Stop(STOP_EVENT);
    await $.turn.complete(ANSWER);
    expect(submitted).toEqual([]);
    await clock.advance(IDLE_MS);
    expect(submitted).toHaveLength(1);
    expect(submitted[0]).toContain(TEMPLATE_TEXT);
    await $.turn.start({ text: submitted[0]!, turnId: 't2' });
}

async function assertIdleChatWritesStateFileThenDropsPrompts($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, createIdleChatMessagesGetter(recorded.submitted), getProcessResultWithServer);

    await startStateTurnAfterIdleTime($, clock, recorded.submitted);
    await $.turn.complete({ ...ANSWER, answer: 'I ran the turn-done script.' });
    assertWrittenFilesHoldMarkerIgnoreFileAndState(recorded.written);
    await clock.settle();
    expect(recorded.commands).toEqual(['exit']);

    const result = await $.prompt.submit({ text: 'hello again', wait: false, origin: { kind: 'composer' } });
    expect(result.drop).toBeDefined();
}

async function runExitUntilStatePromptIsSent($: Engine, clock: TestClock, recorded: RecordedCalls) {
    await $.classic.Stop(STOP_EVENT);
    await $.command.run(getExitCommand());
    await clock.settle();
    expect(recorded.submitted).toHaveLength(1);
    expect(recorded.submitted[0]).toContain(TEMPLATE_TEXT);
    expect(recorded.commands).toEqual([]);
}

async function assertTypingExitWritesStateFileThenExits($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, createStatePromptMessagesGetter(recorded.submitted));

    await runExitUntilStatePromptIsSent($, clock, recorded);
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });

    await $.turn.complete(ANSWER);
    await clock.settle();
    expect(recorded.written).toHaveLength(3);
    expect(recorded.written[2]?.path).toMatch(/^\/work\/my-project\/\.idleState\/\d{4}-\d{2}-\d{2}-\d{4}-abcdef12\.json$/);
    expect(recorded.commands).toEqual(['exit']);
}

function createTitleSearchPathAppender(searchedPaths: string[]) {
    function appendTitleSearchPath(_$: EngineInterface, e: { argv: string[] }) {
        const isTitleSearch = e.argv[0] === 'rg';
        if (isTitleSearch)
            searchedPaths.push(e.argv[e.argv.length - 1]!);
        return { value: NO_PROCESS_FOUND };
    }
    return appendTitleSearchPath;
}

async function assertClassicStopSavesTranscriptPath($: Engine, on: On) {
    // the title search reads the transcript_path of the classic.Stop event
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    const searchedPaths: string[] = [];
    setSessionStubs(on, recorded, createStatePromptMessagesGetter(recorded.submitted), createTitleSearchPathAppender(searchedPaths));

    await $.classic.Stop(STOP_EVENT);
    await $.command.run(getExitCommand());
    await clock.settle();
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
    await $.turn.complete(ANSWER);
    await clock.settle();
    expect(searchedPaths).toEqual(['/logs/chat.jsonl']);
}

test('test_a_throwing_hook_is_logged_under_claude_hooks_logs', assertThrowingHookIsLoggedUnderClaudeHooksLogs);
test('classic.Stop saves the transcript path', assertClassicStopSavesTranscriptPath);
test('idle chat writes a state file, exits, then drops prompts', assertIdleChatWritesStateFileThenDropsPrompts);
test('typing exit writes the state file first, then exits', assertTypingExitWritesStateFileThenExits);
