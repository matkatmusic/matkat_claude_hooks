import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';

function getDispatchOffText(): string {
    return JSON.stringify({ debugLoggingEnabled: false, enablements: { 'tmux-helper': { 'prompt.submit': false } } });
}

function getHelperSkillPrompt() {
    return { text: '/matkat-hooks:tmux-new-helper 2', wait: false, origin: { kind: 'composer' }, command: { name: 'matkat-hooks:tmux-new-helper', args: '2' } } as const;
}

function getNoFileExists() {
    return { value: false };
}

function readDispatchOffText() {
    return { value: getDispatchOffText() };
}

function registerFileStubs(on: On) {
    on('fs.exists', getNoFileExists);
    on('fs.read', readDispatchOffText);
}

function setUpStubs(on: On) {
    const seen: { argvs: string[][]; submitted: string[] } = { argvs: [], submitted: [] };
    function executeProcess(_$: EngineInterface, e: { argv: readonly string[] }) {
        seen.argvs.push([...e.argv]);
        return { value: { exitCode: 0, stdout: '[]', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    }
    function collectSubmittedText(_$: EngineInterface, e: { text: string }) {
        seen.submitted.push(e.text);
        return { text: e.text };
    }
    registerFileStubs(on);
    on('process.run', executeProcess);
    on('prompt.submit', collectSubmittedText);
    return seen;
}

async function assertDisabledEventPassesThroughWithoutRunningScript($: Engine, on: On) {
    // Scenario: with prompt.submit off for tmux-helper, the skill prompt is left alone.
    const seen = setUpStubs(on);
    await $.prompt.submit(getHelperSkillPrompt());
    expect(seen.argvs).toEqual([]);
    expect(seen.submitted).toEqual([getHelperSkillPrompt().text]);
}

test('test_disabled_event_passes_through_without_running_the_script', assertDisabledEventPassesThroughWithoutRunningScript);
