import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getAnswer, getDispatchText, /* getNudgePath, */ getNudgeReply,executeTurnAndWait, setUpCheckerStubs } from './checkerTestHelpers';
import { getEndedSessionId, getFileDoesNotExist, getFixedClockTime, getSessionIdText, getSessionRootPath, getTurnAnswerText } from './registerTestHelpers';

test('test_a_throwing_hook_is_logged_under_claude_hooks_logs', async ($: Engine, on: On) => {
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
});

test('test_all_no_answers_submit_no_prompt', async ($: Engine, on: On) => {
    const { submittedTexts } = setUpCheckerStubs(on, ['no', 'no', 'no']);
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(0);
});

// test_use_typesafe_true_makes_the_hook_throw_before_any_model_call: obsolete, the TypeSafe path is built

// test('test_session_end_removes_the_nudge_file', async ($: Engine, on: On) => {
//     const { processCalls } = setUpCheckerStubs(on, [], getDispatchText(), undefined, true, undefined, [getNudgePath()]);
//     on('session.end', getEndedSessionId);
//     await $.session.end({ reason: 'other', sessionId: 'sess-9', resume: { sessionId: 'sess-9' } } as never);
//     expect(processCalls).toEqual([['rm', getNudgePath()]]);
// });

test('test_session_end_without_a_nudge_file_removes_nothing', async ($: Engine, on: On) => {
    const { processCalls } = setUpCheckerStubs(on, []);
    on('session.end', getEndedSessionId);
    await $.session.end({ reason: 'other', sessionId: 'sess-9', resume: { sessionId: 'sess-9' } } as never);
    expect(processCalls).toHaveLength(0);
});

test('test_reply_that_answers_the_nudge_is_skipped', async ($: Engine, on: On) => {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ['yes', 'yes', 'yes']);
    await $.prompt.submit(getNudgeReply());
    await executeTurnAndWait($);
    expect(modelCalls.count).toBe(0);
    expect(submittedTexts).toEqual(['nudge']);
});

test("test_typed_handoff_turn_with_a_question_submits_no_prompt", async ($: Engine, on: On) => {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ["yes\nPick A or B?"]);
    await $.prompt.submit({ text: "/handoff-state", wait: false, origin: { kind: "composer" } });
    await executeTurnAndWait($, "Pick A or B?");
    expect(modelCalls.count).toBe(0);
    expect(submittedTexts).toEqual(["/handoff-state"]);
});

test("test_plugin_sent_handoff_turn_with_a_question_submits_no_prompt", async ($: Engine, on: On) => {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ["yes\nPick A or B?"]);
    await $.prompt.submit({ text: "/matkat-hooks:handoff-state", wait: false, origin: { kind: "plugin", name: "context-exit" } });
    await executeTurnAndWait($, "Pick A or B?");
    expect(modelCalls.count).toBe(0);
    expect(submittedTexts).toEqual(["/matkat-hooks:handoff-state"]);
});

test("test_idle_state_turn_with_a_question_submits_no_prompt", async ($: Engine, on: On) => {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ["yes\nPick A or B?"]);
    await $.prompt.submit({ text: "state", wait: false, origin: { kind: "plugin", name: "idle-state" } });
    await executeTurnAndWait($, "Pick A or B?");
    expect(modelCalls.count).toBe(0);
    expect(submittedTexts).toEqual(["state"]);
});

test("test_turn_after_a_handoff_turn_is_checked_again", async ($: Engine, on: On) => {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ["yes\nPick A or B?"]);
    await $.prompt.submit({ text: "/handoff-state", wait: false, origin: { kind: "composer" } });
    await executeTurnAndWait($, "Pick A or B?");
    await $.prompt.submit({ text: "next", wait: false, origin: { kind: "composer" } });
    await executeTurnAndWait($, "Pick A or B?");
    expect(modelCalls.count).toBe(1);
    expect(submittedTexts).toHaveLength(3);
});

test('test_reply_with_a_question_submits_one_prompt_from_one_model_call', async ($: Engine, on: On) => {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ['yes\nDo you want the blue one?']);
    await executeTurnAndWait($, 'Do you want the blue one?');
    expect(modelCalls.count).toBe(1);
    expect(submittedTexts).toHaveLength(1);
});

test('test_yes_with_a_line_submits_text_ending_with_the_triggering_phrase', async ($: Engine, on: On) => {
    const { submittedTexts } = setUpCheckerStubs(on, ['yes\nDo you want the blue one?']);
    await executeTurnAndWait($, 'Do you want the blue one?');
    expect(submittedTexts).toHaveLength(1);
    expect(submittedTexts[0]).toMatch(/triggering phrase: Do you want the blue one\?$/);
});

test('test_upper_case_yes_and_spaces_around_the_line_give_the_trimmed_line', async ($: Engine, on: On) => {
    const { submittedTexts } = setUpCheckerStubs(on, ['Yes\n   Pick A or B?   ']);
    await executeTurnAndWait($, 'Pick A or B?');
    expect(submittedTexts).toHaveLength(1);
    expect(submittedTexts[0]).toMatch(/triggering phrase: Pick A or B\?$/);
});

test('test_lines_after_the_first_line_after_yes_are_not_submitted', async ($: Engine, on: On) => {
    const { submittedTexts } = setUpCheckerStubs(on, ['yes\n\nFirst line?\nSecond line?']);
    await executeTurnAndWait($, 'First line? Second line?');
    expect(submittedTexts).toHaveLength(1);
    expect(submittedTexts[0]).toMatch(/triggering phrase: First line\?$/);
});

test('test_yes_with_no_line_throws_that_the_checker_gave_no_line_and_submits_no_prompt', async ($: Engine, on: On) => {
    const { submittedTexts, fileWrites } = setUpCheckerStubs(on, ['yes']);
    on('clock.now', getFixedClockTime);
    await executeTurnAndWait($, 'Do you want the blue one?');
    expect(submittedTexts).toHaveLength(0);
    let failureLogText = '';
    for (const write of fileWrites) {
        const isFailureLog = write.path === '/work/p/.claude_hooks/logs/2026-01-02/ask-dont-dump.log';
        if (isFailureLog)
            failureLogText = write.text;
    }
    expect(failureLogText).toContain('the checker gave no line');
});

test('test_checked_reply_writes_hook_input_and_output_to_the_debug_log', async ($: Engine, on: On) => {
    const debugOnText = getDispatchText().replace('"debugLoggingEnabled": false', '"debugLoggingEnabled": true');
    const { processCalls } = setUpCheckerStubs(on, ['no'], debugOnText);
    on('clock.now', getFixedClockTime);
    await executeTurnAndWait($);
    // Four debug lines: hook input, model request, model reply, hook output.
    expect(processCalls).toHaveLength(4);
});
