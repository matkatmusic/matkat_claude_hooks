import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On, ProcessRunInit } from 'claude-code';
import { getNoReply, getTypedPrompt, getYesReply, setUpStubs } from './testStubs';

type ProcessRunRecord = { argv: readonly string[]; stdin: string };
type DebugLine = {
    kind: string;
    callId?: string;
    source?: string;
    event?: string;
    hook?: string;
    input?: { text: string };
    passedToNext?: { context: readonly string[] }[];
    returned?: { context: readonly string[] };
    request?: { prompt: string; model: string };
    reply?: { text: string };
};

function getDebugOnDispatchText() {
    return '{ "debugLoggingEnabled": true, "enablements": { "bug-report": { "prompt.submit": true }, "feature-request": { "prompt.submit": true }, "change-request": { "prompt.submit": true }, "ask-if-unclear": { "prompt.submit": true } } }';
}

function getDebugOffDispatchText() {
    return '{ "debugLoggingEnabled": false, "enablements": { "bug-report": { "prompt.submit": true }, "feature-request": { "prompt.submit": true }, "change-request": { "prompt.submit": true }, "ask-if-unclear": { "prompt.submit": true } } }';
}

function getSessionRoot() {
    return { value: '/work/p' };
}

function getSessionId() {
    return { value: 'sess-9' };
}

function getNoWriteResult() {
    return { value: undefined };
}

function createProcessRunRecorder(runs: ProcessRunRecord[]) {
    function recordProcessRun(_$: EngineInterface, e: { argv: readonly string[]; init?: ProcessRunInit }) {
        runs.push({ argv: e.argv, stdin: String(e.init?.stdin) });
        return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    }
    return recordProcessRun;
}

function watchDebugLines(on: On) {
    const runs: ProcessRunRecord[] = [];
    on('session.root', getSessionRoot);
    on('session.id', getSessionId);
    on('process.run', createProcessRunRecorder(runs));
    return runs;
}

function parseDebugLines(runs: { stdin: string }[]): DebugLine[] {
    const lines: DebugLine[] = [];
    for (const run of runs)
        lines.push(JSON.parse(run.stdin));
    return lines;
}

function findDebugLine(lines: DebugLine[], kind: string): DebugLine | undefined {
    for (const line of lines) {
        const isKind = line.kind === kind;
        if (isKind)
            return line;
    }
    return undefined;
}

function filterDebugLines(lines: DebugLine[], kind: string): DebugLine[] {
    const matching: DebugLine[] = [];
    for (const line of lines) {
        const isKind = line.kind === kind;
        if (isKind)
            matching.push(line);
    }
    return matching;
}

function getReplyTexts(replies: DebugLine[]): (string | undefined)[] {
    const texts: (string | undefined)[] = [];
    for (const reply of replies)
        texts.push(reply.reply?.text);
    return texts;
}

function getCallIds(replies: DebugLine[]): (string | undefined)[] {
    const callIds: (string | undefined)[] = [];
    for (const reply of replies)
        callIds.push(reply.callId);
    return callIds;
}

function getDebugLineKinds(lines: DebugLine[]): string[] {
    const kinds: string[] = [];
    for (const line of lines)
        kinds.push(line.kind);
    return kinds;
}

function assertHookInputLine(input: DebugLine | undefined) {
    expect(input?.source).toBe('prompt-intent');
    expect(input?.event).toBe('prompt.submit');
    expect(input?.hook).toBe('addIntentContext');
    expect(input?.input?.text).toBe(getTypedPrompt().text);
}

function assertHookOutputLine(output: DebugLine | undefined) {
    expect(output?.passedToNext).toHaveLength(1);
    expect(output?.passedToNext?.[0]?.context).toHaveLength(1);
    expect(output?.returned?.context).toHaveLength(1);
}

async function assertDebugOffWritesNoDebugLines($: Engine, on: On) {
    const runs = watchDebugLines(on);
    setUpStubs(on, [getYesReply(), getNoReply(), getNoReply()], getDebugOffDispatchText());
    await $.prompt.submit(getTypedPrompt());
    expect(runs).toHaveLength(0);
}

async function assertDebugOnLogsHookInputAndOutput($: Engine, on: On) {
    const runs = watchDebugLines(on);
    setUpStubs(on, [getYesReply(), getNoReply(), getNoReply()], getDebugOnDispatchText());
    await $.prompt.submit(getTypedPrompt());
    const lines = parseDebugLines(runs);
    assertHookInputLine(findDebugLine(lines, 'hook.input'));
    assertHookOutputLine(findDebugLine(lines, 'hook.output'));
    expect(runs[0]?.argv.join(' ')).toContain('/work/p/.claude_hooks/debug/sess-9.jsonl');
}

async function assertDebugOnLogsEachModelRequestAndReply($: Engine, on: On) {
    const runs = watchDebugLines(on);
    setUpStubs(on, [getYesReply(), getNoReply(), getNoReply(), getNoReply()], getDebugOnDispatchText());
    await $.prompt.submit(getTypedPrompt());
    const lines = parseDebugLines(runs);
    const requests = filterDebugLines(lines, 'model.request');
    const replies = filterDebugLines(lines, 'model.reply');
    expect(requests).toHaveLength(4);
    expect(replies).toHaveLength(4);
    expect(requests[0]?.request?.prompt).toContain(getTypedPrompt().text);
    expect(requests[0]?.request?.model).toBe('claude-haiku-5-5');
    expect(getReplyTexts(replies)).toContain(getYesReply());
    expect(new Set(getCallIds(replies)).size).toBe(4);
}

async function assertThrowingHookLeavesInputLineWithNoOutputLine($: Engine, on: On) {
    const runs = watchDebugLines(on);
    setUpStubs(on, ['yes, a bug', getNoReply(), getNoReply()], getDebugOnDispatchText());
    on('fs.write', getNoWriteResult);
    await $.prompt.submit(getTypedPrompt());
    const kinds = getDebugLineKinds(parseDebugLines(runs));
    expect(kinds).toContain('hook.input');
    expect(kinds).not.toContain('hook.output');
}

test('test_debug_logging_off_writes_no_debug_lines', assertDebugOffWritesNoDebugLines);
test('test_debug_logging_on_logs_the_hook_input_and_output', assertDebugOnLogsHookInputAndOutput);
test('test_debug_logging_on_logs_each_model_request_and_reply', assertDebugOnLogsEachModelRequestAndReply);
test('test_a_throwing_hook_leaves_its_input_line_and_no_output_line', assertThrowingHookLeavesInputLineWithNoOutputLine);
