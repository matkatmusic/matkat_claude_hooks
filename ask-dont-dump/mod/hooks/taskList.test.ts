import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { FsEntry, ModelCompleteResult, On } from 'claude-code';
import { formatOpenTasks, isEveryTaskNumberOpen } from './taskList';
import { getUsage } from './checkerStubHandlers';
import { getDispatchText, getSettingsText, executeTurnAndWait } from './checkerTestHelpers';

function getOpenTasks() {
    return [{ id: '290', subject: 'Commit it' }, { id: '12', subject: 'Fix it' }];
}

function assertOpenTaskNumberInReplyIsEveryNumberOpen() {
    expect(isEveryTaskNumberOpen('doing #12 now', getOpenTasks())).toBe(true);
}

test('test_open_task_number_in_reply_is_every_number_open', assertOpenTaskNumberInReplyIsEveryNumberOpen);

function assertTwoOpenTaskNumbersInReplyAreEveryNumberOpen() {
    expect(isEveryTaskNumberOpen('doing #12 and #290 now', getOpenTasks())).toBe(true);
}

test('test_two_open_task_numbers_in_reply_are_every_number_open', assertTwoOpenTaskNumbersInReplyAreEveryNumberOpen);

function assertUnknownTaskNumberInReplyIsNotEveryNumberOpen() {
    expect(isEveryTaskNumberOpen('doing #13 now', getOpenTasks())).toBe(false);
}

test('test_unknown_task_number_in_reply_is_not_every_number_open', assertUnknownTaskNumberInReplyIsNotEveryNumberOpen);

function assertOneOpenAndOneUnknownNumberIsNotEveryNumberOpen() {
    expect(isEveryTaskNumberOpen('doing #12 and #13 now', getOpenTasks())).toBe(false);
}

test('test_one_open_and_one_unknown_number_is_not_every_number_open', assertOneOpenAndOneUnknownNumberIsNotEveryNumberOpen);

function assertNumberWithoutHashIsNotEveryNumberOpen() {
    expect(isEveryTaskNumberOpen('doing 290 now', getOpenTasks())).toBe(false);
}

test('test_number_without_hash_is_not_every_number_open', assertNumberWithoutHashIsNotEveryNumberOpen);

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

async function assertConfigDirSetReadsTasksFromConfigDirTasksFolder($: Engine, on: On) {
    on('session.root', getSessionRootPath);
    on('session.messages', getEmptySessionMessages);
    on('fs.exists', getFileDoesNotExist);
    on('prompt.submit', getPromptText);
    on('turn.complete', getTurnAnswerText);
    on('env.get', getEnvValue);
    on('fs.read', readConfigDirFileText);
    const modelPrompts = setUpModelPromptCapture(on);
    const listedPaths = setUpListedPathCapture(on);
    await executeTurnAndWait($, 'there is a crash in the viewer');
    expect(listedPaths).toEqual(['/cfg/tasks/proj']);
    expect(modelPrompts.join('\n')).toContain('From config dir');
}

test('test_config_dir_set_reads_tasks_from_config_dir_tasks_folder', assertConfigDirSetReadsTasksFromConfigDirTasksFolder);

function assertFormatOpenTasksWritesOneLinePerTask() {
    expect(formatOpenTasks(getOpenTasks())).toBe('#290 Commit it\n#12 Fix it');
}

test('test_format_open_tasks_writes_one_line_per_task', assertFormatOpenTasksWritesOneLinePerTask);
