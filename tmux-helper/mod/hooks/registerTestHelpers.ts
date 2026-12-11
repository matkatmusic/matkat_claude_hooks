// test-helpers
import type { EngineInterface, On } from 'claude-code';

interface ProcessResult { exitCode: number; stdout: string; stderr: string }
interface Seen { argvs: string[][]; submitted: string[] }

function getNoticeTemplate(): string {
    return 'helpers have been created.  use them for work instead of your own subagents:  {helperHandles}';
}

export function getDispatchOnText(): string {
    return JSON.stringify({ debugLoggingEnabled: false, enablements: { 'tmux-helper': { 'prompt.submit': true } }, values: { 'claude-tmux': { CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE: getNoticeTemplate() } } });
}

export function getHelperSkillPrompt() {
    return { text: '/matkat-hooks:tmux-new-helper 2', wait: false, origin: { kind: 'composer' }, command: { name: 'matkat-hooks:tmux-new-helper', args: '2' } } as const;
}

function getNoFileExists() {
    return { value: false };
}

function createDispatchReader(dispatchText: string) {
    function readDispatchText() {
        return { value: dispatchText };
    }
    return readDispatchText;
}

function createProcessRunner(seen: Seen, processResult: ProcessResult) {
    function executeProcess(_$: EngineInterface, e: { argv: readonly string[] }) {
        seen.argvs.push([...e.argv]);
        return { value: { ...processResult, isStdoutTruncated: false, isStderrTruncated: false } };
    }
    return executeProcess;
}

function createSubmittedTextCollector(seen: Seen) {
    function collectSubmittedText(_$: EngineInterface, e: { text: string }) {
        seen.submitted.push(e.text);
        return { text: e.text };
    }
    return collectSubmittedText;
}

interface FileWrite { path: string; text: string }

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

function getZeroNow() {
    return { value: 0 };
}

export function setUpFailureLogStubs(on: On, writes: FileWrite[]) {
    on('fs.write', createWriteAppender(writes));
    on('session.root', getWorkRoot);
    on('session.id', getSessionId);
    on('clock.now', getZeroNow);
}

export function setUpStubs(on: On, dispatchText: string, processResult: ProcessResult) {
    const seen: Seen = { argvs: [], submitted: [] };
    on('fs.exists', getNoFileExists);
    on('fs.read', createDispatchReader(dispatchText));
    on('process.run', createProcessRunner(seen, processResult));
    on('prompt.submit', createSubmittedTextCollector(seen));
    return seen;
}
