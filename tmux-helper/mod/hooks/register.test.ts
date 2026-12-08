import { test, expect, mock } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';

interface ProcessResult { exitCode: number; stdout: string; stderr: string }
interface Seen { argvs: string[][]; submitted: string[] }
interface FileWrite { path: string; text: string }

function getNoticeTemplate(): string {
    return 'helpers have been created.  use them for work instead of your own subagents:  {helperHandles}';
}

function getExpectedNotice(): string {
    return 'helpers have been created.  use them for work instead of your own subagents:  @X-helper-1, @X-helper-2';
}

function getDispatchOnText(): string {
    return JSON.stringify({ debugLoggingEnabled: false, enablements: { 'tmux-helper': { 'prompt.submit': true } }, values: { 'claude-tmux': { CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE: getNoticeTemplate() } } });
}

function getDispatchOffText(): string {
    return JSON.stringify({ debugLoggingEnabled: false, enablements: { 'tmux-helper': { 'prompt.submit': false } }, values: { 'claude-tmux': { CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE: getNoticeTemplate() } } });
}

function getScriptPathEnd(): string {
    return '/../../claude-tmux/individualSession/openHelperChats.ts';
}

function getHelperSkillPrompt() {
    return { text: '/matkat-hooks:tmux-new-helper 2', wait: false, origin: { kind: 'composer' }, command: { name: 'matkat-hooks:tmux-new-helper', args: '2' } } as const;
}

function getOtherSkillPrompt() {
    return { text: '/matkat-hooks:catch-up', wait: false, origin: { kind: 'composer' }, command: { name: 'matkat-hooks:catch-up', args: '' } } as const;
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
    function runProcess(_$: EngineInterface, e: { argv: readonly string[] }) {
        seen.argvs.push([...e.argv]);
        return { value: { ...processResult, isStdoutTruncated: false, isStderrTruncated: false } };
    }
    return runProcess;
}

function createSubmittedTextCollector(seen: Seen) {
    function collectSubmittedText(_$: EngineInterface, e: { text: string }) {
        seen.submitted.push(e.text);
        return { text: e.text };
    }
    return collectSubmittedText;
}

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

function setUpStubs(on: On, dispatchText: string, processResult: ProcessResult) {
    const seen: Seen = { argvs: [], submitted: [] };
    on('fs.exists', getNoFileExists);
    on('fs.read', createDispatchReader(dispatchText));
    on('process.run', createProcessRunner(seen, processResult));
    on('prompt.submit', createSubmittedTextCollector(seen));
    return seen;
}

async function assertHelperSkillOpensChatsDropsPromptAndSendsNotice($: Engine, on: On) {
    // Scenario: the typed skill runs the open script, drops the prompt, and sends the notice.
    const clock = mock.clock(on, { now: 0 });
    const seen = setUpStubs(on, getDispatchOnText(), { exitCode: 0, stdout: '["X helper 1","X helper 2"]\n', stderr: '' });
    // the person types the skill with the argument 2
    const returned = await $.prompt.submit(getHelperSkillPrompt());
    // the open script runs once, with bun, the session title and the argument text
    expect(seen.argvs).toHaveLength(1);
    expect(seen.argvs[0]?.[0]).toBe('bun');
    expect(seen.argvs[0]?.[1]?.endsWith(getScriptPathEnd())).toBe(true);
    expect(seen.argvs[0]?.slice(2)).toEqual(['', '2']);
    // the skill prompt is dropped before it reaches the model
    expect(returned.drop).toBeDefined();
    expect(seen.submitted).toEqual([]);
    // after the timer, the plugin sends the exact notice
    await clock.settle();
    expect(seen.submitted).toEqual([getExpectedNotice()]);
}

async function assertOtherCommandPassesThroughWithoutRunningScript($: Engine, on: On) {
    // Scenario: a different command is left alone.
    const seen = setUpStubs(on, getDispatchOnText(), { exitCode: 0, stdout: '[]', stderr: '' });
    await $.prompt.submit(getOtherSkillPrompt());
    expect(seen.argvs).toEqual([]);
    expect(seen.submitted).toEqual([getOtherSkillPrompt().text]);
}

async function assertDisabledEventPassesThroughWithoutRunningScript($: Engine, on: On) {
    // Scenario: with prompt.submit off for tmux-helper, the skill prompt is left alone.
    const seen = setUpStubs(on, getDispatchOffText(), { exitCode: 0, stdout: '[]', stderr: '' });
    await $.prompt.submit(getHelperSkillPrompt());
    expect(seen.argvs).toEqual([]);
    expect(seen.submitted).toEqual([getHelperSkillPrompt().text]);
}

async function assertNonZeroExitCodeThrowsWithStderr($: Engine, on: On) {
    // Scenario: the open script fails. The hook throws, and the engine log holds the stderr text.
    const writes: FileWrite[] = [];
    const seen = setUpStubs(on, getDispatchOnText(), { exitCode: 2, stdout: '', stderr: 'no tmux session' });
    on('fs.write', createWriteAppender(writes));
    on('session.root', getWorkRoot);
    on('session.id', getSessionId);
    on('clock.now', getZeroNow);
    await $.prompt.submit(getHelperSkillPrompt());
    expect(seen.argvs).toHaveLength(1);
    expect(writes).toHaveLength(1);
    expect(writes[0]?.text).toContain('event=prompt.submit throw: ');
    expect(writes[0]?.text).toContain('no tmux session');
}

test('test_helper_skill_opens_chats_drops_the_prompt_and_sends_the_notice', assertHelperSkillOpensChatsDropsPromptAndSendsNotice);
test('test_other_command_passes_through_without_running_the_script', assertOtherCommandPassesThroughWithoutRunningScript);
test('test_disabled_event_passes_through_without_running_the_script', assertDisabledEventPassesThroughWithoutRunningScript);
test('test_non_zero_exit_code_throws_with_the_stderr_text', assertNonZeroExitCodeThrowsWithStderr);
