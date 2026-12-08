import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import {
    getAnswer,
    getNoProcessFoundResult,
    getStateObject,
    getStopEvent,
    getTemplateText,
    createRecordedCalls,
    getAssistantMessage,
    getUserMessage,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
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

function createStatePromptMessagesGetter(submitted: string[]) {
    function getMessages() {
        return {
            value: [
                getUserMessage(`The idle-state plugin sent a message:\n${submitted[0]}`),
                getAssistantMessage(JSON.stringify(getStateObject())),
            ],
        };
    }
    return getMessages;
}

async function executeExitUntilStatePromptIsSent($: Engine, clock: TestClock, recorded: RecordedCalls) {
    await $.classic.Stop(getStopEvent());
    await $.command.run(getExitCommand());
    await clock.settle();
    expect(recorded.submitted).toHaveLength(1);
    expect(recorded.submitted[0]).toContain(getTemplateText());
    expect(recorded.commands).toEqual([]);
}

async function assertTypingExitWritesStateFileThenExits($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, createStatePromptMessagesGetter(recorded.submitted));

    await executeExitUntilStatePromptIsSent($, clock, recorded);
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });

    await $.turn.complete(getAnswer());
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
        return { value: getNoProcessFoundResult() };
    }
    return appendTitleSearchPath;
}

async function assertClassicStopSavesTranscriptPath($: Engine, on: On) {
    // the title search reads the transcript_path of the classic.Stop event
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    const searchedPaths: string[] = [];
    setSessionStubs(on, recorded, createStatePromptMessagesGetter(recorded.submitted), createTitleSearchPathAppender(searchedPaths));

    await $.classic.Stop(getStopEvent());
    await $.command.run(getExitCommand());
    await clock.settle();
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
    await $.turn.complete(getAnswer());
    await clock.settle();
    expect(searchedPaths).toEqual(['/logs/chat.jsonl']);
}

test('test_a_throwing_hook_is_logged_under_claude_hooks_logs', assertThrowingHookIsLoggedUnderClaudeHooksLogs);
test('classic.Stop saves the transcript path', assertClassicStopSavesTranscriptPath);
test('typing exit writes the state file first, then exits', assertTypingExitWritesStateFileThenExits);
