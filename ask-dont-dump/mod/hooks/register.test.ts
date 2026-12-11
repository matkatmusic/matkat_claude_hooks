import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getAnswer, getDispatchText, getNudgePath, getNudgeReply,executeTurnAndWait, setUpCheckerStubs } from './checkerTestHelpers';

function getFileDoesNotExist() {
    return { value: false };
}

function getSessionRootPath() {
    return { value: '/work/p' };
}

function getSessionIdText() {
    return { value: 'sess-9' };
}

function getFixedClockTime() {
    return { value: Date.UTC(2026, 0, 2, 3, 4, 5) };
}

function getTurnAnswerText(_$: unknown, e: { answer: string }) {
    return { text: e.answer };
}

function getEndedSessionId(_$: unknown, e: { sessionId: string }) {
    return { sessionId: e.sessionId };
}

async function assertThrowingHookIsLogged($: Engine, on: On) {
    const writes: { path: string; text: string }[] = [];
    function appendFileWrite(_$: unknown, e: { path: string; text: string }) {
        writes.push(e);
        return { value: undefined };
    }
    on('fs.exists', getFileDoesNotExist);
    on('fs.write', appendFileWrite);
    on('session.root', getSessionRootPath);
    on('session.id', getSessionIdText);
    on('clock.now', getFixedClockTime);
    on('turn.complete', getTurnAnswerText);

    await $.turn.complete(getAnswer());
    expect(writes).toEqual([{ path: '/work/p/.claude_hooks/logs/2026-01-02/ask-dont-dump.log', text: '2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: no implementation for fs.read\n' }]);
}

test('test_a_throwing_hook_is_logged_under_claude_hooks_logs', assertThrowingHookIsLogged);

async function assertAllNoAnswersSubmitNoPrompt($: Engine, on: On) {
    const { submittedTexts } = setUpCheckerStubs(on, ['no', 'no', 'no']);
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(0);
}

test('test_all_no_answers_submit_no_prompt', assertAllNoAnswersSubmitNoPrompt);

// test_use_typesafe_true_makes_the_hook_throw_before_any_model_call: obsolete, the TypeSafe path is built

async function assertSessionEndRemovesNudgeFile($: Engine, on: On) {
    const { processCalls } = setUpCheckerStubs(on, [], getDispatchText(), undefined, true, undefined, [getNudgePath()]);
    on('session.end', getEndedSessionId);
    await $.session.end({ reason: 'other', sessionId: 'sess-9', resume: { sessionId: 'sess-9' } } as never);
    expect(processCalls).toEqual([['rm', getNudgePath()]]);
}

test('test_session_end_removes_the_nudge_file', assertSessionEndRemovesNudgeFile);

async function assertSessionEndWithoutNudgeFileRemovesNothing($: Engine, on: On) {
    const { processCalls } = setUpCheckerStubs(on, []);
    on('session.end', getEndedSessionId);
    await $.session.end({ reason: 'other', sessionId: 'sess-9', resume: { sessionId: 'sess-9' } } as never);
    expect(processCalls).toHaveLength(0);
}

test('test_session_end_without_a_nudge_file_removes_nothing', assertSessionEndWithoutNudgeFileRemovesNothing);

async function assertReplyThatAnswersNudgeIsSkipped($: Engine, on: On) {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ['yes', 'yes', 'yes']);
    await $.prompt.submit(getNudgeReply());
    await executeTurnAndWait($);
    expect(modelCalls.count).toBe(0);
    expect(submittedTexts).toEqual(['nudge']);
}

test('test_reply_that_answers_the_nudge_is_skipped', assertReplyThatAnswersNudgeIsSkipped);

async function assertReplyWithQuestionSubmitsOnePromptFromOneModelCall($: Engine, on: On) {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ['yes']);
    await executeTurnAndWait($, 'Do you want the blue one?');
    expect(modelCalls.count).toBe(1);
    expect(submittedTexts).toHaveLength(1);
}

test('test_reply_with_a_question_submits_one_prompt_from_one_model_call', assertReplyWithQuestionSubmitsOnePromptFromOneModelCall);

async function assertCheckedReplyWritesHookInputAndOutputToDebugLog($: Engine, on: On) {
    const debugOnText = getDispatchText().replace('"debugLoggingEnabled": false', '"debugLoggingEnabled": true');
    const { processCalls } = setUpCheckerStubs(on, ['no'], debugOnText);
    on('clock.now', getFixedClockTime);
    await executeTurnAndWait($);
    // Four debug lines: hook input, model request, model reply, hook output.
    expect(processCalls).toHaveLength(4);
}

test('test_checked_reply_writes_hook_input_and_output_to_the_debug_log', assertCheckedReplyWritesHookInputAndOutputToDebugLog);
