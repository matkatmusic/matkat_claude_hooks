// test-helpers
import type { EngineInterface, HttpInit, On } from 'claude-code';

export function getQuestionsText() {
    return '{ "reportsBug": { "type": "noul", "instructions": "Does the reply report a bug?" } }';
}

export function getTurnAnswer() {
    return { answer: 'found a crash', durationMs: 12, isAborted: false, turnId: 't1', reason: 'answer' } as const;
}

export function getExampleQuestionsText() {
    return JSON.stringify({
        reportsBug: {
            type: 'noul',
            instructions: '`projectFolder` is the project. `rule` defines a bug. Does `agentReply` report a bug?',
            criteria: { true: '`agentReply` reports a bug.', false: '`agentReply` does not report a bug.' },
        },
    });
}

export function getExampleStateText() {
    return '{"agentReply":"found a crash","projectFolder":"/work/p","rule":"fixed"}';
}

interface StubOptions { apiKey?: string; fetchStatus?: number; answers?: unknown; userDispatchText?: string; dispatchText?: string }
interface FetchCall { url: string; init?: HttpInit }
interface FileWrite { path: string; text: string }
interface StubRecords { fetchCalls: FetchCall[]; toasts: string[]; readPaths: string[]; envNames: string[]; existsPaths: string[]; fileWrites: FileWrite[] }

function getNoulAnswers() {
    return { reportsBug: { type: 'noul', noul: 0.5 } };
}

function readDispatcherText(path: string, options: StubOptions): string | undefined {
    const isUserDispatchFile = path.endsWith('/dispatcher/user-dispatch.json');
    if (isUserDispatchFile)
        return options.userDispatchText;
    const isDispatchFile = path.endsWith('/dispatcher/dispatch.json');
    if (isDispatchFile)
        return options.dispatchText;
    return undefined;
}

function getStubbedFileText(path: string, questionsText: string, stateText: string, options: StubOptions): string {
    const isQuestionsFile = path.endsWith('/hooks/questions.json');
    if (isQuestionsFile)
        return questionsText;
    const isStateFile = path.endsWith('/hooks/state.json');
    if (isStateFile)
        return stateText;
    const dispatcherText = readDispatcherText(path, options);
    if (dispatcherText !== undefined)
        return dispatcherText;
    throw new Error(`unexpected read of ${path}`);
}

function createFileReader(records: StubRecords, questionsText: string, stateText: string, options: StubOptions) {
    function readFileText(_$: EngineInterface, e: { path: string }) {
        records.readPaths.push(e.path);
        const text = getStubbedFileText(e.path, questionsText, stateText, options);
        return { value: text };
    }
    return readFileText;
}

function createFileExistsChecker(records: StubRecords, options: StubOptions) {
    function getFileExists(_$: EngineInterface, e: { path: string }) {
        records.existsPaths.push(e.path);
        return { value: readDispatcherText(e.path, options) !== undefined };
    }
    return getFileExists;
}

function createFileWriteAppender(records: StubRecords) {
    function appendFileWrite(_$: EngineInterface, e: { path: string; text: string }) {
        records.fileWrites.push({ path: e.path, text: e.text });
        return { value: undefined };
    }
    return appendFileWrite;
}

function createEnvReader(records: StubRecords, apiKey: string | undefined) {
    function getEnvValue(_$: EngineInterface, e: { name: string }) {
        records.envNames.push(e.name);
        if (e.name === 'TYPESAFE_API_KEY')
            return { value: apiKey };
        return { value: undefined };
    }
    return getEnvValue;
}

function createFetchAppender(records: StubRecords, answers: unknown, fetchStatus: number) {
    function appendFetchCall(_$: EngineInterface, e: { url: string; init?: HttpInit }) {
        records.fetchCalls.push({ url: e.url, init: e.init });
        const text = JSON.stringify({ model: 'jev-latest', answers, usage: {} });
        return { value: { status: fetchStatus, ok: fetchStatus === 200, headers: {}, text } };
    }
    return appendFetchCall;
}

function createToastAppender(records: StubRecords) {
    function appendToast(_$: EngineInterface, e: { text: string }) {
        records.toasts.push(e.text);
        return { value: undefined };
    }
    return appendToast;
}

function getWorkRootValue() {
    return { value: '/work/p' };
}

function getTurnAnswerText(_$: EngineInterface, e: { answer: string }) {
    return { text: e.answer };
}

function getClockNowValue() {
    return { value: Date.UTC(2026, 0, 2, 3, 4, 5) };
}

export function setUpStubs(on: On, questionsText: string, stateText: string, options: StubOptions = {}) {
    const { fetchStatus = 200, answers = getNoulAnswers() } = options;
    const apiKey = 'apiKey' in options ? options.apiKey : 'test-key';
    const records: StubRecords = { fetchCalls: [], toasts: [], readPaths: [], envNames: [], existsPaths: [], fileWrites: [] };
    on('fs.read', createFileReader(records, questionsText, stateText, options));
    on('env.get', createEnvReader(records, apiKey));
    on('session.root', getWorkRootValue);
    on('http.fetch', createFetchAppender(records, answers, fetchStatus));
    on('ui.toast', createToastAppender(records));
    on('turn.complete', getTurnAnswerText);
    on('fs.exists', createFileExistsChecker(records, options));
    on('fs.write', createFileWriteAppender(records));
    on('clock.now', getClockNowValue);
    return records;
}

export function readRequestBody(fetchCalls: FetchCall[]) {
    const firstInit = fetchCalls[0]!.init as { body: string };
    return JSON.parse(firstInit.body);
}

export function findResultWrites(fileWrites: FileWrite[]) {
    const resultWrites: FileWrite[] = [];
    for (const write of fileWrites) {
        const isResultFile = write.path.includes('/hooks/results/');
        if (isResultFile)
            resultWrites.push(write);
    }
    return resultWrites;
}
