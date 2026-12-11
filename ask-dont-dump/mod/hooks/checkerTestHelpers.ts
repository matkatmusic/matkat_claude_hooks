// test-helpers
import type { FsEntry, Hook, On } from 'claude-code';
import type { Engine } from 'claude-code/testing';
import { createCheckerStubRecords, registerModelStubs, registerRecordingStubs, registerSessionStubs, type FileStubInputs } from './checkerStubHandlers';

export function getAnswer() {
    return { answer: 'done', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as const;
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
    const nudgePath = getNudgePath();
    for (const write of fileWrites) {
        if (write.path === nudgePath)
            nudgeTexts.push(write.text);
    }
    const nudgeText = nudgeTexts.pop();
    if (nudgeText === undefined)
        throw new Error('the nudge file was not written');
    return JSON.parse(nudgeText) as { did: string; do: string; proof: string }[];
}

function findFileText(path: string, inputs: FileStubInputs): string | undefined {
    const isUserDispatchPath = path.endsWith('user-dispatch.json');
    if (isUserDispatchPath)
        return inputs.userDispatchText;
    const isSettingsPath = path.endsWith('/.claude/settings.json');
    if (isSettingsPath)
        return inputs.settingsText;
    const isQuestionsPath = path.endsWith('typesafeQuestions.json');
    if (isQuestionsPath)
        return inputs.questionsText;
    const isTaskPath = path.startsWith('/home/u/.claude/tasks/proj/');
    if (isTaskPath)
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
