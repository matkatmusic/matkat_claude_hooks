// test-helpers
import type { EngineInterface, On } from 'claude-code';

export interface FileWrite { path: string; text: string }
export interface SubmittedPrompt { text: string; origin: unknown }

export function getDispatchOnText(): string {
    return '{ "debugLoggingEnabled": false, "enablements": { "anything-for-me": { "session.start": true } } }';
}

export function getDispatchOnWithDebugText(): string {
    return getDispatchOnText().replace('"debugLoggingEnabled": false', '"debugLoggingEnabled": true');
}

export function getNoFileExists() {
    return { value: false };
}

export function getUndefinedValue() {
    return { value: undefined };
}

export function getWorkRoot() {
    return { value: '/work/p' };
}

export function getSessionId() {
    return { value: 'sess-9' };
}

export function getNowValue() {
    return { value: Date.UTC(2026, 0, 2, 3, 4, 5) };
}

export function readDispatchOnText() {
    return { value: getDispatchOnText() };
}

export function readDispatchOnWithDebugText() {
    return { value: getDispatchOnWithDebugText() };
}

export function getCwdFromStart(_$: EngineInterface, e: { cwd: string }) {
    return { cwd: e.cwd };
}

export function getSubmittedText(_$: EngineInterface, e: { text: string }) {
    return { text: e.text };
}

export function createWriteAppender(writes: FileWrite[]) {
    function appendWrite(_$: EngineInterface, e: FileWrite) {
        writes.push(e);
        return { value: undefined };
    }
    return appendWrite;
}

export function createPromptAppender(submitted: SubmittedPrompt[]) {
    function appendPrompt(_$: EngineInterface, e: { text: string; origin: unknown }) {
        submitted.push({ text: e.text, origin: e.origin });
        return { text: e.text };
    }
    return appendPrompt;
}

export function createProcessRunEventAppender(events: string[]) {
    function appendProcessRunEvent(_$: EngineInterface, e: unknown) {
        const requestText = JSON.stringify(e);
        const isHookOutputLine = requestText.includes('hook.output');
        if (isHookOutputLine) {
            const isCommandHookOutputLine = requestText.includes('sendPromptOnCommandRun');
            if (isCommandHookOutputLine)
                events.push('debug-output');
        }
        return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    }
    return appendProcessRunEvent;
}

export function createTimerEventAppender(events: string[]) {
    function appendTimerEvent() {
        events.push('clock.after');
        return { value: undefined };
    }
    return appendTimerEvent;
}

export function setUpThrowingHookRecording(on: On) {
    const writes: FileWrite[] = [];
    on('fs.exists', getNoFileExists);
    on('session.start', getCwdFromStart);
    on('fs.write', createWriteAppender(writes));
    on('session.root', getWorkRoot);
    on('session.id', getSessionId);
    on('clock.now', getNowValue);
    return writes;
}

export function setUpPromptSubmitRecording(on: On) {
    const submitted: SubmittedPrompt[] = [];
    on('fs.exists', getNoFileExists);
    on('fs.read', readDispatchOnText);
    on('prompt.submit', createPromptAppender(submitted));
    return submitted;
}

export function setUpDebugOutputRecording(on: On) {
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
