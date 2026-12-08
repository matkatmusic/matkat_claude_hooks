import type { FsEntry, Hook, On, SessionMessage } from 'claude-code';
import type { Engine } from 'claude-code/testing';
import { findKeywordIndex, formatStubAnswer } from './checkerStubAnswers';

export function getAnswer() {
    return { answer: 'done', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as const;
}

export function getUsage() {
    return { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
}

export function getNudgeReply() {
    return { text: 'nudge', wait: false, origin: { kind: 'plugin', name: 'ask-dont-dump' } } as const;
}

export function getDispatchText() {
    return '{ "debugLoggingEnabled": false, "enablements": { "ask-dont-dump": { "prompt.submit": true, "turn.complete": true, "session.end": true } }, "values": { "ask-dont-dump": { "useTypesafe": false, "typesafeQuestions": "hooks/typesafeQuestions.json" } } }';
}

export function getDispatchOffText() {
    return '{ "debugLoggingEnabled": false, "enablements": { "ask-dont-dump": { "prompt.submit": false, "turn.complete": false, "session.end": false } }, "values": { "ask-dont-dump": { "useTypesafe": false, "typesafeQuestions": "hooks/typesafeQuestions.json" } } }';
}

export interface TypesafeStubs { questionsText?: string; apiKey?: string; fetchStatus?: number; fetchText?: string }

export function getSettingsText() {
    return '{ "env": { "CLAUDE_CODE_TASK_LIST_ID": "proj" } }';
}

export function getOpenSubject() {
    return 'Commit the prompt-intent change';
}

export function getInProgressSubject() {
    return 'Write the retry helper';
}

export function getCompletedSubject() {
    return 'Fix the old viewer bug';
}

function getTaskFiles(): Record<string, string> {
    return {
        '290.json': JSON.stringify({ id: '290', subject: getOpenSubject(), status: 'pending' }),
        '291.json': JSON.stringify({ id: '291', subject: getCompletedSubject(), status: 'completed' }),
        '292.json': JSON.stringify({ id: '292', subject: getInProgressSubject(), status: 'in_progress' }),
    };
}

function getTaskDirNames() {
    return ['290.json', '291.json', '292.json', '.lock'];
}

function listTaskDirEntries() {
    const entries: FsEntry[] = [];
    for (const name of getTaskDirNames())
        entries.push({ name, kind: 'file', size: 0, mtimeMs: 0, isLink: false });
    return entries;
}

export function getNudgePath() {
    return '/work/p/.claude_hooks/ask-dont-dump/sess-9.json';
}

export function readNudgeFile(fileWrites: { path: string; text: string }[]) {
    const nudgeTexts: string[] = [];
    for (const write of fileWrites) {
        if (write.path === getNudgePath())
            nudgeTexts.push(write.text);
    }
    const nudgeText = nudgeTexts.pop();
    if (nudgeText === undefined)
        throw new Error('the nudge file was not written');
    return JSON.parse(nudgeText) as { did: string; do: string; proof: string }[];
}

interface RecordedFetchInit { method: string; headers: Record<string, string>; body: string }

interface CheckerStubRecords {
    submittedTexts: string[];
    modelCalls: { count: number };
    modelPrompts: string[];
    fileWrites: { path: string; text: string }[];
    processCalls: string[][];
    fetchCalls: { url: string; init: RecordedFetchInit }[];
}

interface FileStubInputs {
    dispatchText: string;
    userDispatchText: string | undefined;
    settingsText: string;
    questionsText: string | undefined;
    existingFiles: string[];
}

interface FetchStubInputs {
    apiKey: string;
    fetchStatus: number;
    fetchText: string;
}

function createCheckerStubRecords(): CheckerStubRecords {
    return { submittedTexts: [], modelCalls: { count: 0 }, modelPrompts: [], fileWrites: [], processCalls: [], fetchCalls: [] };
}

function registerSessionStubs(on: On, messages: unknown[]) {
    function getWorkRoot() {
        return { value: '/work/p' };
    }
    function getMessages() {
        return { value: messages as SessionMessage[] };
    }
    function getSessionId() {
        return { value: 'sess-9' };
    }
    on('session.root', getWorkRoot);
    on('session.id', getSessionId);
    on('session.messages', getMessages);
}

function createFileWriteHandler(fileWrites: CheckerStubRecords['fileWrites']): Hook<'fs.write'> {
    const appendFileWrite: Hook<'fs.write'> = (_$, e) => {
        fileWrites.push({ path: e.path, text: e.text });
        return { value: undefined };
    };
    return appendFileWrite;
}

function createProcessRunHandler(processCalls: CheckerStubRecords['processCalls']): Hook<'process.run'> {
    const appendProcessCall: Hook<'process.run'> = (_$, e) => {
        processCalls.push([...e.argv]);
        return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    };
    return appendProcessCall;
}

function createEnvGetHandler(apiKey: string): Hook<'env.get'> {
    const getEnvValue: Hook<'env.get'> = (_$, e) => {
        const isConfigDirName = e.name === 'CLAUDE_CONFIG_DIR';
        if (isConfigDirName)
            return { value: undefined };
        const isApiKeyName = e.name === 'TYPESAFE_API_KEY';
        if (isApiKeyName)
            return { value: apiKey };
        return { value: '/home/u' };
    };
    return getEnvValue;
}

function createFetchHandler(fetchCalls: CheckerStubRecords['fetchCalls'], inputs: FetchStubInputs): Hook<'http.fetch'> {
    const appendFetchCall: Hook<'http.fetch'> = (_$, e) => {
        fetchCalls.push({ url: e.url, init: e.init as RecordedFetchInit });
        const isOk = inputs.fetchStatus >= 200 && inputs.fetchStatus < 300;
        return { value: { status: inputs.fetchStatus, ok: isOk, headers: {}, text: inputs.fetchText } };
    };
    return appendFetchCall;
}

function registerRecordingStubs(on: On, records: CheckerStubRecords, fetchInputs: FetchStubInputs) {
    on('fs.write', createFileWriteHandler(records.fileWrites));
    on('process.run', createProcessRunHandler(records.processCalls));
    on('env.get', createEnvGetHandler(fetchInputs.apiKey));
    on('http.fetch', createFetchHandler(records.fetchCalls, fetchInputs));
}

function findFileText(path: string, inputs: FileStubInputs): string | undefined {
    if (path.endsWith('user-dispatch.json'))
        return inputs.userDispatchText;
    if (path.endsWith('/.claude/settings.json'))
        return inputs.settingsText;
    if (path.endsWith('typesafeQuestions.json'))
        return inputs.questionsText;
    if (path.startsWith('/home/u/.claude/tasks/proj/'))
        return getTaskFiles()[path.slice(path.lastIndexOf('/') + 1)];
    return inputs.dispatchText;
}

function createFileExistsHandler(inputs: FileStubInputs): Hook<'fs.exists'> {
    const getFileExists: Hook<'fs.exists'> = (_$, e) => {
        const isUserDispatchFile = e.path.endsWith('user-dispatch.json');
        if (isUserDispatchFile)
            return { value: inputs.userDispatchText !== undefined };
        return { value: inputs.existingFiles.includes(e.path) };
    };
    return getFileExists;
}

function registerFileStubs(on: On, inputs: FileStubInputs) {
    function listTaskDirectory() {
        return { value: listTaskDirEntries() };
    }
    function readFileText(_$: unknown, e: { path: string }) {
        return { value: findFileText(e.path, inputs) as string };
    }
    on('fs.list', listTaskDirectory);
    on('fs.exists', createFileExistsHandler(inputs));
    on('fs.read', readFileText);
}

function createModelCompleteHandler(records: CheckerStubRecords, answers: string[], isAnswered: boolean): Hook<'model.complete'> {
    const getModelReply: Hook<'model.complete'> = (_$, e) => {
        records.modelCalls.count++;
        records.modelPrompts.push(e.prompt);
        if (!isAnswered)
            return { value: { isAnswered: false, reason: 'empty-reply', usage: getUsage() } };
        const answerKind = answers[findKeywordIndex(e.prompt)] ?? 'no';
        const text = formatStubAnswer(answerKind, e.prompt);
        return { value: { isAnswered: true, text, usage: getUsage() } };
    };
    return getModelReply;
}

function registerModelStubs(on: On, records: CheckerStubRecords, answers: string[], isAnswered: boolean) {
    function appendSubmittedText(_$: unknown, e: { text: string }) {
        records.submittedTexts.push(e.text);
        return { text: e.text };
    }
    function getTurnText(_$: unknown, e: { answer: string }) {
        return { text: e.answer };
    }
    on('model.complete', createModelCompleteHandler(records, answers, isAnswered));
    on('prompt.submit', appendSubmittedText);
    on('turn.complete', getTurnText);
}

// answers ('yes', 'yes-sentence-not-in-reply', 'no') in order: question or choice, unfinished work, bug, repo state, task, missing feature, open items
export function setUpCheckerStubs(on: On, answers: string[], dispatchText = getDispatchText(), userDispatchText?: string, isAnswered = true, settingsText = getSettingsText(), existingFiles: string[] = [], messages: unknown[] = [], typesafe: TypesafeStubs = {}) {
    const { questionsText, apiKey = 'test-key', fetchStatus = 200, fetchText = '{}' } = typesafe;
    const records = createCheckerStubRecords();
    registerSessionStubs(on, messages);
    registerRecordingStubs(on, records, { apiKey, fetchStatus, fetchText });
    registerFileStubs(on, { dispatchText, userDispatchText, settingsText, questionsText, existingFiles });
    registerModelStubs(on, records, answers, isAnswered);
    return records;
}

export async function executeTurnAndWait($: Engine, answer: string = getAnswer().answer) {
    await $.turn.complete({ ...getAnswer(), answer });
    await new Promise(resolve => setTimeout(resolve, 0));
}
