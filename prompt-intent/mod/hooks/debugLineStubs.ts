// test-helpers
import type { EngineInterface, On, ProcessRunInit } from 'claude-code';

interface ProcessRunRecord { argv: readonly string[]; stdin: string }
export interface DebugLine {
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
}

export function getDebugOnDispatchText() {
    return '{ "debugLoggingEnabled": true, "enablements": { "bug-report": { "prompt.submit": true }, "feature-request": { "prompt.submit": true }, "change-request": { "prompt.submit": true }, "ask-if-unclear": { "prompt.submit": true } } }';
}

export function getDebugOffDispatchText() {
    return '{ "debugLoggingEnabled": false, "enablements": { "bug-report": { "prompt.submit": true }, "feature-request": { "prompt.submit": true }, "change-request": { "prompt.submit": true }, "ask-if-unclear": { "prompt.submit": true } } }';
}

function getSessionRoot() {
    return { value: '/work/p' };
}

function getSessionId() {
    return { value: 'sess-9' };
}

function createProcessRunRecorder(runs: ProcessRunRecord[]) {
    function pushProcessRun(_$: EngineInterface, e: { argv: readonly string[]; init?: ProcessRunInit }) {
        runs.push({ argv: e.argv, stdin: String(e.init?.stdin) });
        return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    }
    return pushProcessRun;
}

export function registerDebugLineWatch(on: On) {
    const runs: ProcessRunRecord[] = [];
    on('session.root', getSessionRoot);
    on('session.id', getSessionId);
    on('process.run', createProcessRunRecorder(runs));
    return runs;
}

export function parseDebugLines(runs: { stdin: string }[]): DebugLine[] {
    const lines: DebugLine[] = [];
    for (const run of runs)
        lines.push(JSON.parse(run.stdin));
    return lines;
}

export function findDebugLine(lines: DebugLine[], kind: string): DebugLine | undefined {
    for (const line of lines) {
        const isKind = line.kind === kind;
        if (isKind)
            return line;
    }
    return undefined;
}

export function filterDebugLines(lines: DebugLine[], kind: string): DebugLine[] {
    const matching: DebugLine[] = [];
    for (const line of lines) {
        const isKind = line.kind === kind;
        if (isKind)
            matching.push(line);
    }
    return matching;
}

export function getReplyTexts(replies: DebugLine[]): (string | undefined)[] {
    const texts: (string | undefined)[] = [];
    for (const reply of replies)
        texts.push(reply.reply?.text);
    return texts;
}

export function getCallIds(replies: DebugLine[]): (string | undefined)[] {
    const callIds: (string | undefined)[] = [];
    for (const reply of replies)
        callIds.push(reply.callId);
    return callIds;
}

export function getDebugLineKinds(lines: DebugLine[]): string[] {
    const kinds: string[] = [];
    for (const line of lines)
        kinds.push(line.kind);
    return kinds;
}
