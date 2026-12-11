// test-helpers
import type { Hook, On, SessionMessage } from 'claude-code';
import { findKeywordIndex, formatStubAnswer } from './checkerStubAnswers';

export function getUsage() {
    return { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
}

interface RecordedFetchInit { method: string; headers: Record<string, string>; body: string }

export interface CheckerStubRecords {
    submittedTexts: string[];
    modelCalls: { count: number };
    modelPrompts: string[];
    fileWrites: { path: string; text: string }[];
    processCalls: string[][];
    fetchCalls: { url: string; init: RecordedFetchInit }[];
}

export interface FileStubInputs {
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

export function createCheckerStubRecords(): CheckerStubRecords {
    return { submittedTexts: [], modelCalls: { count: 0 }, modelPrompts: [], fileWrites: [], processCalls: [], fetchCalls: [] };
}

export function registerSessionStubs(on: On, messages: unknown[]) {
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

export function registerRecordingStubs(on: On, records: CheckerStubRecords, fetchInputs: FetchStubInputs) {
    on('fs.write', createFileWriteHandler(records.fileWrites));
    on('process.run', createProcessRunHandler(records.processCalls));
    on('env.get', createEnvGetHandler(fetchInputs.apiKey));
    on('http.fetch', createFetchHandler(records.fetchCalls, fetchInputs));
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

export function registerModelStubs(on: On, records: CheckerStubRecords, answers: string[], isAnswered: boolean) {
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
