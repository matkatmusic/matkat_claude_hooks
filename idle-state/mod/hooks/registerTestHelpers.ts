// test-helpers
import { expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface } from 'claude-code';
import {
    getNoProcessFoundResult,
    getStateObject,
    getStopEvent,
    getTemplateText,
    getAssistantMessage,
    getUserMessage,
} from './idleStateTestHelpers';
import { setUpClockAndEnv } from './sessionStubHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';
import { getExitCommand } from './registerExitTestHelpers';

type TestClock = ReturnType<typeof setUpClockAndEnv>;
export interface FileWrite { path: string; text: string }

export function getNoFileExists() {
    return { value: false };
}

export function getCwdFromStart(_$: EngineInterface, e: { cwd: string }) {
    return { cwd: e.cwd };
}

export function createWriteAppender(writes: FileWrite[]) {
    function appendWrite(_$: EngineInterface, e: FileWrite) {
        writes.push(e);
        return { value: undefined };
    }
    return appendWrite;
}

export function getWorkRoot() {
    return { value: '/work/p' };
}

export function getSessionId() {
    return { value: 'sess-9' };
}

export function getNowValue() {
    return { value: Date.UTC(2026, 0, 2, 3, 4, 5) };
}

export function createStatePromptMessagesGetter(submitted: string[]) {
    function getMessages() {
        return {
            value: [
                getUserMessage(`The idle-state plugin sent a message:\n${submitted[0]}`),
                getAssistantMessage(JSON.stringify(getStateObject())),
            ],
        };
    }
    return getMessages;
}

export async function executeExitUntilStatePromptIsSent($: Engine, clock: TestClock, recorded: RecordedCalls) {
    await $.classic.Stop(getStopEvent());
    await $.command.run(getExitCommand());
    await clock.settle();
    expect(recorded.submitted).toHaveLength(1);
    expect(recorded.submitted[0]).toContain(getTemplateText());
    expect(recorded.commands).toEqual([]);
}

export function createTitleSearchPathAppender(searchedPaths: string[]) {
    function appendTitleSearchPath(_$: EngineInterface, e: { argv: string[] }) {
        const isTitleSearch = e.argv[0] === 'rg';
        if (isTitleSearch)
            searchedPaths.push(e.argv[e.argv.length - 1]!);
        return { value: getNoProcessFoundResult() };
    }
    return appendTitleSearchPath;
}
