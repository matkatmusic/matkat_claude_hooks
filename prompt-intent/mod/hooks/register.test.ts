import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import { getAllOffDispatchText, getAllOnDispatchText, getNoReply, getPluginPrompt, getTypedPrompt, getYesReply, setUpStubs } from './testStubs';

type WriteRecord = { path: string; text: string };

function getClaudeTmuxNotice() {
    return { text: '[claude-tmux-team] @"a 2" replaces @"a 1". Use the ListAgents tool to check chat names. No task to track this swap is necessary. No reply is necessary.', wait: false, origin: { kind: 'composer' } } as const;
}

function getTwoItemsReply() {
    return '{"yes": ["the save button does", "also the load menu is"]}';
}

function getWorkSessionRoot() {
    return { value: '/work/p' };
}

function getWorkSessionId() {
    return { value: 'sess-9' };
}

function createWriteRecorder(writes: WriteRecord[]) {
    function recordWrite(_$: EngineInterface, e: WriteRecord) {
        writes.push(e);
        return { value: undefined };
    }
    return recordWrite;
}

function registerWriteStubs(on: On, writes: WriteRecord[]) {
    on('fs.write', createWriteRecorder(writes));
    on('session.root', getWorkSessionRoot);
    on('session.id', getWorkSessionId);
}

async function assertBugReportYesAddsOneBlock($: Engine, on: On) {
    const seen = setUpStubs(on, [getYesReply(), getNoReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.context).toHaveLength(1);
}

async function assertFeatureRequestYesAddsOneBlock($: Engine, on: On) {
    const seen = setUpStubs(on, [getNoReply(), getYesReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.context).toHaveLength(1);
}

async function assertChangeRequestYesAddsOneBlock($: Engine, on: On) {
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getYesReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.context).toHaveLength(1);
}

async function assertThreeYesAnswersAddThreeDifferentBlocks($: Engine, on: On) {
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(new Set(seen.context).size).toBe(3);
}

// weak test (4): same as test_no_items_add_no_context

async function assertDisabledHooksAskNoModel($: Engine, on: On) {
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply()], getAllOffDispatchText());
    await $.prompt.submit(getTypedPrompt());
    expect(seen.context).toBeUndefined();
    expect(seen.modelCalls).toBe(0);
}

async function assertPluginOriginPromptIsNotClassified($: Engine, on: On) {
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply()]);
    await $.prompt.submit(getPluginPrompt());
    expect(seen.context).toBeUndefined();
    expect(seen.modelCalls).toBe(0);
}

async function assertClaudeTmuxPrefixedPromptIsNotClassified($: Engine, on: On) {
    // The prompt starts with [claude-tmux and comes from the composer.
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply()]);
    await $.prompt.submit(getClaudeTmuxNotice());
    // The hook asks no model, adds no context, and leaves the text as it was.
    expect(seen.modelCalls).toBe(0);
    expect(seen.context).toBeUndefined();
    expect(seen.text).toBe(getClaudeTmuxNotice().text);
}

// The engine skips a hook that throws, so a thrown error shows as a prompt with no context.
async function assertNoModelAnswerAddsNoContext($: Engine, on: On) {
    const seen = setUpStubs(on, [], getAllOnDispatchText(), false);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.modelCalls).toBeGreaterThan(0);
    expect(seen.context).toBeUndefined();
}

async function assertAbortedModelReplyAddsNoContextAndLogsNoFailure($: Engine, on: On) {
    const writes: WriteRecord[] = [];
    const seen = setUpStubs(on, [], getAllOnDispatchText(), false, 'aborted');
    registerWriteStubs(on, writes);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.modelCalls).toBeGreaterThan(0);
    expect(seen.context).toBeUndefined();
    expect(writes).toHaveLength(0);
}

async function assertTwoItemsAreListedInTheContext($: Engine, on: On) {
    const seen = setUpStubs(on, [getTwoItemsReply(), getNoReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.context).toHaveLength(1);
    expect(seen.context?.[0]).toContain('"the save button does"');
    expect(seen.context?.[0]).toContain('"also the load menu is"');
}

async function assertNoItemsAddsNoContext($: Engine, on: On) {
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.modelCalls).toBe(4);
    expect(seen.context).toBeUndefined();
}

// The engine skips a hook that throws, so a thrown error shows as a prompt with no context.
async function assertBadJsonMakesTheHookThrowAndAddsNoContext($: Engine, on: On) {
    const seen = setUpStubs(on, ['yes, a bug', getNoReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.modelCalls).toBeGreaterThan(0);
    expect(seen.context).toBeUndefined();
}

// The hook throws on bad JSON: it adds no context and its failure is logged.
async function assertThrowingHookIsLoggedAndAddsNoContext($: Engine, on: On) {
    const writes: WriteRecord[] = [];
    const seen = setUpStubs(on, ['yes, a bug', getNoReply(), getNoReply()]);
    registerWriteStubs(on, writes);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.context).toBeUndefined();
    expect(writes).toHaveLength(1);
    expect(writes[0]?.path).toBe('/work/p/.claude_hooks/logs/1970-01-01/prompt-intent.log');
    expect(writes[0]?.text).toContain('1970-01-01T00:00:00.000Z session=sess-9 event=prompt.submit throw: ');
}

test('test_a_throwing_hook_is_logged_and_adds_no_context',assertThrowingHookIsLoggedAndAddsNoContext);
test('test_aborted_model_reply_adds_no_context_and_logs_no_failure', assertAbortedModelReplyAddsNoContextAndLogsNoFailure);
test('test_two_items_are_listed_in_the_context', assertTwoItemsAreListedInTheContext);
test('test_no_items_add_no_context', assertNoItemsAddsNoContext);
test('test_bad_json_makes_the_hook_throw_and_adds_no_context', assertBadJsonMakesTheHookThrowAndAddsNoContext);
test('test_bug_report_yes_adds_one_context_block', assertBugReportYesAddsOneBlock);
test('test_feature_request_yes_adds_one_context_block', assertFeatureRequestYesAddsOneBlock);
test('test_change_request_yes_adds_one_context_block', assertChangeRequestYesAddsOneBlock);
test('test_three_yes_answers_add_three_different_blocks', assertThreeYesAnswersAddThreeDifferentBlocks);
// weak test (4): same as test_no_items_add_no_context
test('test_disabled_hooks_add_no_context_and_ask_no_model', assertDisabledHooksAskNoModel);
test('test_plugin_origin_prompt_is_not_classified', assertPluginOriginPromptIsNotClassified);
test('test_prompt_starting_with_claude_tmux_is_skipped', assertClaudeTmuxPrefixedPromptIsNotClassified);
test('test_model_with_no_answer_makes_the_hook_throw_and_adds_no_context', assertNoModelAnswerAddsNoContext);
