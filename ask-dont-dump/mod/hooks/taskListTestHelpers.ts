// test-helpers
import type { FsEntry, ModelCompleteResult, On } from 'claude-code';
import { getUsage } from './checkerStubHandlers';
import { getDispatchText, getSettingsText } from './checkerTestHelpers';

export function getOpenTasks() {
    return [{ id: '290', subject: 'Commit it' }, { id: '12', subject: 'Fix it' }];
}

function getSessionRootPath() {
    return { value: '/work/p' };
}

function getEmptySessionMessages() {
    return { value: [] };
}

function getFileDoesNotExist() {
    return { value: false };
}

function getPromptText(_$: unknown, e: { text: string }) {
    return { text: e.text };
}

function getTurnAnswerText(_$: unknown, e: { answer: string }) {
    return { text: e.answer };
}

function getEnvValue(_$: unknown, e: { name: string }) {
    const isConfigDirName = e.name === 'CLAUDE_CONFIG_DIR';
    if (isConfigDirName)
        return { value: '/cfg' };
    return { value: '/home/u' };
}

function readConfigDirFileText(_$: unknown, e: { path: string }) {
    const isSettingsFile = e.path.endsWith('/.claude/settings.json');
    if (isSettingsFile)
        return { value: getSettingsText() };
    const isTaskFile = e.path === '/cfg/tasks/proj/5.json';
    if (isTaskFile)
        return { value: JSON.stringify({ id: '5', subject: 'From config dir', status: 'pending' }) };
    return { value: getDispatchText() };
}

function setUpModelPromptCapture(on: On): string[] {
    const modelPrompts: string[] = [];
    function appendModelPrompt(_$: unknown, e: { prompt: string }): { value: ModelCompleteResult } {
        modelPrompts.push(e.prompt);
        return { value: { isAnswered: true, text: 'no', usage: getUsage() } };
    }
    on('model.complete', appendModelPrompt);
    return modelPrompts;
}

function setUpListedPathCapture(on: On): string[] {
    const listedPaths: string[] = [];
    function appendListedPath(_$: unknown, e: { path: string }): { value: FsEntry[] } {
        listedPaths.push(e.path);
        return { value: [{ name: '5.json', kind: 'file', size: 0, mtimeMs: 0, isLink: false }] };
    }
    on('fs.list', appendListedPath);
    return listedPaths;
}

export function setUpConfigDirStubs(on: On) {
    on('session.root', getSessionRootPath);
    on('session.messages', getEmptySessionMessages);
    on('fs.exists', getFileDoesNotExist);
    on('prompt.submit', getPromptText);
    on('turn.complete', getTurnAnswerText);
    on('env.get', getEnvValue);
    on('fs.read', readConfigDirFileText);
    const modelPrompts = setUpModelPromptCapture(on);
    const listedPaths = setUpListedPathCapture(on);
    return { modelPrompts, listedPaths };
}
