import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getAllOffDispatchText, getNoReply, getPluginPrompt, getTypedPrompt, getYesReply, setUpStubs } from './testStubs';

function getClaudeTmuxNotice() {
    return { text: '[claude-tmux-team] @"a 2" replaces @"a 1". Use the ListAgents tool to check chat names. No task to track this swap is necessary. No reply is necessary.', wait: false, origin: { kind: 'composer' } } as const;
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

async function assertNoItemsAddsNoContext($: Engine, on: On) {
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.modelCalls).toBe(4);
    expect(seen.context).toBeUndefined();
}

test('test_no_items_add_no_context', assertNoItemsAddsNoContext);
test('test_bug_report_yes_adds_one_context_block', assertBugReportYesAddsOneBlock);
test('test_feature_request_yes_adds_one_context_block', assertFeatureRequestYesAddsOneBlock);
test('test_change_request_yes_adds_one_context_block', assertChangeRequestYesAddsOneBlock);
test('test_three_yes_answers_add_three_different_blocks', assertThreeYesAnswersAddThreeDifferentBlocks);
// weak test (4): same as test_no_items_add_no_context
test('test_disabled_hooks_add_no_context_and_ask_no_model', assertDisabledHooksAskNoModel);
test('test_plugin_origin_prompt_is_not_classified', assertPluginOriginPromptIsNotClassified);
test('test_prompt_starting_with_claude_tmux_is_skipped', assertClaudeTmuxPrefixedPromptIsNotClassified);
