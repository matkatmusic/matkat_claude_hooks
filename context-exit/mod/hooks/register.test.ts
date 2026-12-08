import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { Hook, On } from 'claude-code';
import { ANSWER, watchContext } from './contextTestHelpers';

interface WrittenFile { path: string; text: string }

function getDefaultToastMilliseconds(): number {
    return 4000;
}

function getSessionIdResult() {
    return { value: 'sess-9' };
}

function getUndefinedValueResult() {
    return { value: undefined };
}

function getFalseValueResult() {
    return { value: false };
}

function getProjectRootResult() {
    return { value: '/work/p' };
}

function getFixedTimeResult() {
    return { value: Date.UTC(2026, 0, 2, 3, 4, 5) };
}

function getPromptTextResult(_$: unknown, e: { text: string }) {
    return { text: e.text };
}

function getAnswerTextResult(_$: unknown, e: { answer: string }) {
    return { text: e.answer };
}

function createMarkerWriteHandler(markerWrites: string[]): Hook<'fs.write'> {
    const storeMarkerWrite: Hook<'fs.write'> = (_$, e) => {
        markerWrites.push(e.path);
        return { value: undefined };
    };
    return storeMarkerWrite;
}

function createRemoveCommandHandler(removeCommands: string[][]): Hook<'process.run'> {
    const storeRemoveCommand: Hook<'process.run'> = (_$, e) => {
        removeCommands.push([...e.argv]);
        return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    };
    return storeRemoveCommand;
}

function createFileWriteHandler(writes: WrittenFile[]): Hook<'fs.write'> {
    const storeFileWrite: Hook<'fs.write'> = (_$, e) => {
        writes.push({ path: e.path, text: e.text });
        return { value: undefined };
    };
    return storeFileWrite;
}

function registerStopHooksOffMarkerHandlers(on: On) {
    const markerWrites: string[] = [];
    const removeCommands: string[][] = [];
    on('session.id', getSessionIdResult);
    on('env.get', getUndefinedValueResult);
    on('prompt.submit', getPromptTextResult);
    on('fs.write', createMarkerWriteHandler(markerWrites));
    on('process.run', createRemoveCommandHandler(removeCommands));
    return { markerWrites, removeCommands };
}

async function sendPrompt($: Engine, text: string) {
    await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } });
}

async function assertHandoffPromptWritesMarkerAndTurnCompleteRemovesIt($: Engine, on: On) {
    watchContext($, on, 10);
    const { markerWrites, removeCommands } = registerStopHooksOffMarkerHandlers(on);
    await sendPrompt($, '/handoff-state');
    expect(markerWrites).toHaveLength(1);
    expect(markerWrites[0]!.endsWith('/dispatcher/stop-hooks-off/sess-9')).toBe(true);
    expect(removeCommands).toEqual([]);
    await $.turn.complete(ANSWER);
    expect(removeCommands).toHaveLength(1);
    expect(removeCommands[0]!.slice(0, 2)).toEqual(['rm', '-f']);
    expect(removeCommands[0]![2]!.endsWith('/dispatcher/stop-hooks-off/sess-9')).toBe(true);
}

async function assertLongHandoffPromptWritesMarker($: Engine, on: On) {
    watchContext($, on, 10);
    const { markerWrites } = registerStopHooksOffMarkerHandlers(on);
    await sendPrompt($, '/matkat-hooks:handoff-state');
    expect(markerWrites).toHaveLength(1);
}

async function assertNormalPromptWritesNoMarker($: Engine, on: On) {
    watchContext($, on, 10);
    const { markerWrites, removeCommands } = registerStopHooksOffMarkerHandlers(on);
    await sendPrompt($, 'fix the bug');
    await $.turn.complete(ANSWER);
    expect(markerWrites).toEqual([]);
    expect(removeCommands).toEqual([]);
}

async function assertThrowingHookIsLoggedUnderHooksLogsFolder($: Engine, on: On) {
    const writes: WrittenFile[] = [];
    on('fs.exists', getFalseValueResult);
    on('fs.write', createFileWriteHandler(writes));
    on('session.root', getProjectRootResult);
    on('session.id', getSessionIdResult);
    on('clock.now', getFixedTimeResult);
    on('turn.complete', getAnswerTextResult);

    await $.turn.complete(ANSWER);
    expect(writes).toEqual([{ path: '/work/p/.claude_hooks/logs/2026-01-02/context-exit.log', text: '2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: no implementation for fs.read\n' }]);
}

async function assertContextBelowLimitShowsNoMessage($: Engine, on: On) {
    const { toasts } = watchContext($, on, 29);
    await $.turn.complete(ANSWER);
    expect(toasts).toEqual([]);
}

async function assertContextOverLimitShowsOneMessageAndNoRepeat($: Engine, on: On) {
    const { toasts, context } = watchContext($, on, 31);
    await $.turn.complete(ANSWER);
    expect(toasts).toHaveLength(1);
    context.percent = 32;
    await $.turn.complete(ANSWER);
    expect(toasts).toHaveLength(1);
}

async function assertHigherLevelShowsNewMessageOnceEach($: Engine, on: On) {
    const { toasts, context } = watchContext($, on, 31);
    await $.turn.complete(ANSWER);
    context.percent = 55;
    await $.turn.complete(ANSWER);
    context.percent = 60;
    await $.turn.complete(ANSWER);
    context.percent = 85;
    await $.turn.complete(ANSWER);
    context.percent = 90;
    await $.turn.complete(ANSWER);
    expect(toasts).toHaveLength(3);
}

async function assertJumpToHighLevelShowsOneMessage($: Engine, on: On) {
    const { toasts } = watchContext($, on, 85);
    await $.turn.complete(ANSWER);
    expect(toasts).toHaveLength(1);
}

async function assertMessageStaysLongerThanDefaultToast($: Engine, on: On) {
    const { toasts } = watchContext($, on, 31);
    await $.turn.complete(ANSWER);
    expect(toasts[0]?.timeoutMs).toBeGreaterThan(getDefaultToastMilliseconds());
}

test('a /handoff-state prompt writes the stop-hooks-off marker and turn.complete removes it', assertHandoffPromptWritesMarkerAndTurnCompleteRemovesIt);

test('a /matkat-hooks:handoff-state prompt writes the stop-hooks-off marker', assertLongHandoffPromptWritesMarker);

test('a normal prompt writes no marker and its turn.complete removes none', assertNormalPromptWritesNoMarker);

test('a hook that throws is logged under .claude_hooks/logs and the failure still stands', assertThrowingHookIsLoggedUnderHooksLogsFolder);

test('context below the limit shows no message', assertContextBelowLimitShowsNoMessage);

test('context over the limit shows one message and no repeat at the same level', assertContextOverLimitShowsOneMessageAndNoRepeat);

test('a higher level shows a new message once each', assertHigherLevelShowsNewMessageOnceEach);

test('a jump straight to a high level shows one message', assertJumpToHighLevelShowsOneMessage);

test('the message stays on screen longer than the default', assertMessageStaysLongerThanDefaultToast);

// weak test (4): same as 'context over the limit shows one message and no repeat at the same level'
