import type { On } from 'claude-code';

export const IDLE_MS = 3300000;
export const STATE_OBJECT = {
    version: 2,
    work: ['built the idle-state mod'],
    done: [{ item: 'tests pass', files: [], isCommitted: true }],
    not_done: ['live test'],
    files: ['hooks/register.ts'],
    runningPrograms: [
        { command: 'bun run server', purpose: 'serves the app' },
        { command: 'bun run watcher', purpose: 'watches files' },
    ],
    nextSteps: ['run it in a real chat'],
    traps: ['a Stop hook adds extra turns'],
};
export const TEMPLATE_TEXT = '{ "work": ["what this chat worked on"] }';
export const ANSWER = { answer: 'the state', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as const;
export const DISPATCH_ALL_ON = '{ "debugLoggingEnabled": false, "enablements": { "idle-state": { "session.start": true, "session.end": true, "prompt.submit": true, "turn.complete": true, "turn.start": true, "tool.call": true, "command.run": true } }, "values": { "idle-state": { "CLAUDE_HOOKS_IDLE_MINUTES": "55" } } }';
export const DISPATCH_ALL_ON_WITH_DEBUG = DISPATCH_ALL_ON.replace('"debugLoggingEnabled": false', '"debugLoggingEnabled": true');
export const DISPATCH_ALL_OFF ='{ "debugLoggingEnabled": false, "enablements": { "idle-state": { "session.start": false, "session.end": false, "prompt.submit": false, "turn.complete": false, "turn.start": false, "tool.call": false, "command.run": false } }, "values": { "idle-state": { "CLAUDE_HOOKS_IDLE_MINUTES": "55" } } }';
export const STOP_EVENT = { stop_hook_active: false, transcript_path: '/logs/chat.jsonl' } as const;
export const MARKER_PATH_END = '/dispatcher/stop-hooks-off/abcdef1234567890';
export const NO_PROCESS_FOUND = { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false };

export interface RecordedCalls {
    written: { path: string; text: string }[];
    commands: string[];
    submitted: string[];
}

export function createRecordedCalls(): RecordedCalls {
    return { written: [], commands: [], submitted: [] };
}

export interface StubEvent {
    path: string;
    text: string;
    command: string;
    argv?: string[];
    answer: string;
    turnId: string;
}

export type StubHandler = (_$: unknown, e: StubEvent) => unknown;
type StubOn = (name: string, handler: StubHandler) => void;

export function getStubOn(on: On) {
    return on as unknown as StubOn;
}

export const existingFsPathEnds: string[] = [];
export const fsFileTextsByPathEnd: Record<string, string> = {};

function getFsExists(_$: unknown, e: StubEvent) {
    for (const pathEnd of existingFsPathEnds) {
        const isPathEnd = e.path.endsWith(pathEnd);
        if (isPathEnd)
            return { value: true };
    }
    return { value: false };
}

function getFsFileText(path: string) {
    for (const pathEnd of Object.keys(fsFileTextsByPathEnd)) {
        const isPathEnd = path.endsWith(pathEnd);
        if (isPathEnd)
            return fsFileTextsByPathEnd[pathEnd];
    }
    return TEMPLATE_TEXT;
}

function createFsFileReader(dispatchText: string): StubHandler {
    function readFsFile(_$: unknown, e: StubEvent) {
        const isDispatchFile = e.path.endsWith('dispatch.json');
        if (isDispatchFile)
            return { value: dispatchText };
        return { value: getFsFileText(e.path) };
    }
    return readFsFile;
}

export function setFsStubs(on: On, dispatchText = DISPATCH_ALL_ON) {
    const stubOn = getStubOn(on);
    stubOn('fs.exists', getFsExists);
    stubOn('fs.read', createFsFileReader(dispatchText));
}

export function getAssistantMessage(text: string) {
    return { role: 'assistant', text, toolUses: [] };
}

export function getUserMessage(text: string) {
    return { role: 'user', text, toolUses: [] };
}
