import { test, expect, mock } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';

interface FileWrite { path: string; text: string }
interface SubmittedPrompt { text: string; origin: unknown }

// const PROMPT_TEXT = 'Is there anything for me to look at right now that would resolve or close some items on the task list, or provide the information needed for a pending task?';

function getDispatchOnText(): string {
    return '{ "debugLoggingEnabled": false, "enablements": { "anything-for-me": { "session.start": true } } }';
}

function getDispatchOnWithDebugText(): string {
    return getDispatchOnText().replace('"debugLoggingEnabled": false', '"debugLoggingEnabled": true');
}

function getNoFileExists() {
    return { value: false };
}

function getUndefinedValue() {
    return { value: undefined };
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

function readDispatchOnText() {
    return { value: getDispatchOnText() };
}

function readDispatchOnWithDebugText() {
    return { value: getDispatchOnWithDebugText() };
}

function getCwdFromStart(_$: EngineInterface, e: { cwd: string }) {
    return { cwd: e.cwd };
}

function getSubmittedText(_$: EngineInterface, e: { text: string }) {
    return { text: e.text };
}

function createWriteAppender(writes: FileWrite[]) {
    function appendWrite(_$: EngineInterface, e: FileWrite) {
        writes.push(e);
        return { value: undefined };
    }
    return appendWrite;
}

function createPromptAppender(submitted: SubmittedPrompt[]) {
    function appendPrompt(_$: EngineInterface, e: { text: string; origin: unknown }) {
        submitted.push({ text: e.text, origin: e.origin });
        return { text: e.text };
    }
    return appendPrompt;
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
    expect(writes).toEqual([{ path: '/work/p/.claude_hooks/logs/2026-01-02/anything-for-me.log', text: '2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: no implementation for fs.read\n' }]);
}

test('a hook that throws is logged under .claude_hooks/logs and the failure still stands', assertThrowingHookIsLoggedUnderClaudeHooksLogs);

async function assertRunningTheCommandSubmitsThePromptAsTheUser($: Engine, on: On) {
    const clock = mock.clock(on, { now: 0 });
    const submitted: SubmittedPrompt[] = [];
    on('fs.exists', getNoFileExists);
    on('fs.read', readDispatchOnText);
    on('prompt.submit', createPromptAppender(submitted));

    await $.command.run({ command: 'anything-for-me', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } });
    await clock.settle();
    expect(submitted).toHaveLength(1);
    expect(submitted[0]?.origin).toEqual({ kind: 'plugin', name: 'anything-for-me', asUser: true });
}

test('running the command submits the prompt as the user', assertRunningTheCommandSubmitsThePromptAsTheUser);

function createProcessRunEventAppender(events: string[]) {
    function appendProcessRunEvent(_$: EngineInterface, e: unknown) {
        const requestText = JSON.stringify(e);
        const isCommandHookOutputLine = requestText.includes('hook.output') && requestText.includes('sendPromptOnCommandRun');
        if (isCommandHookOutputLine)
            events.push('debug-output');
        return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    }
    return appendProcessRunEvent;
}

function createTimerEventAppender(events: string[]) {
    function appendTimerEvent() {
        events.push('clock.after');
        return { value: undefined };
    }
    return appendTimerEvent;
}

function setUpDebugOutputRecording(on: On) {
    const events: string[] = [];
    on('session.root', getWorkRoot);
    on('session.id', getSessionId);
    on('clock.now', getNowValue);
    on('fs.exists', getNoFileExists);
    on('fs.read', readDispatchOnWithDebugText);
    on('fs.write', getUndefinedValue);
    on('process.run', createProcessRunEventAppender(events));
    on('clock.after', createTimerEventAppender(events));
    on('prompt.submit', getSubmittedText);
    return events;
}

async function waitForHooksToFinish() {
    await new Promise(resolve => setTimeout(resolve, 50));
}

async function assertDebugOutputLineIsWrittenBeforeTimerIsSet($: Engine, on: On) {
    // debug logging on: the hook.output debug line is written first, the timer is set after it
    const events = setUpDebugOutputRecording(on);

    await $.command.run({ command: 'anything-for-me', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } });
    await waitForHooksToFinish();
    expect(events).toEqual(['debug-output', 'clock.after']);
}

test('with debug logging on, the command writes the hook.output debug line before it sets the timer', assertDebugOutputLineIsWrittenBeforeTimerIsSet);
