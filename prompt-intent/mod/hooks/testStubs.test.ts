import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getAllOffDispatchText, getAllOnDispatchText, getNoReply, getTypedPrompt, getYesReply, setUpStubs } from './testStubs';

test('test_seen_starts_empty', async ($: Engine, on: On) => {
    // Stub everything and submit nothing.
    const seen = setUpStubs(on, []);
    // Nothing is seen yet.
    expect(seen).toEqual({ context: undefined, text: undefined, modelCalls: 0 });
});

test('test_submitted_text_is_seen', async ($: Engine, on: On) => {
    // Stub the model so every check says no.
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply(), getNoReply()]);
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // The stub saw the typed text and no context.
    expect(seen.text).toBe(getTypedPrompt().text);
    expect(seen.context).toBeUndefined();
});

test('test_first_answer_is_for_the_bug_check', async ($: Engine, on: On) => {
    // Stub the model so only the first answer says yes.
    const seen = setUpStubs(on, [getYesReply(), getNoReply(), getNoReply(), getNoReply()]);
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // One context block is added and the text stays the same.
    expect(seen.context).toHaveLength(1);
    expect(seen.text).toBe(getTypedPrompt().text);
});

test('test_second_answer_is_for_the_feature_check', async ($: Engine, on: On) => {
    // Stub the model so only the second answer says yes.
    const seen = setUpStubs(on, [getNoReply(), getYesReply(), getNoReply(), getNoReply()]);
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // One context block is added and the text stays the same.
    expect(seen.context).toHaveLength(1);
    expect(seen.text).toBe(getTypedPrompt().text);
});

test('test_third_answer_is_for_the_change_check', async ($: Engine, on: On) => {
    // Stub the model so only the third answer says yes.
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getYesReply(), getNoReply()]);
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // One context block is added and the text stays the same.
    expect(seen.context).toHaveLength(1);
    expect(seen.text).toBe(getTypedPrompt().text);
});

test('test_fourth_answer_is_for_the_ask_if_unclear_check', async ($: Engine, on: On) => {
    // Stub the model so only the fourth answer says yes.
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply(), getYesReply()]);
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // The text changes and no context block is added.
    expect(seen.text).not.toBe(getTypedPrompt().text);
    expect(seen.context).toBeUndefined();
});

test('test_missing_answers_count_as_no', async ($: Engine, on: On) => {
    // Stub the model with no answers.
    const seen = setUpStubs(on, []);
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // All four checks are asked and none adds context or changes the text.
    expect(seen.modelCalls).toBe(4);
    expect(seen.context).toBeUndefined();
    expect(seen.text).toBe(getTypedPrompt().text);
});

test('test_default_dispatch_text_turns_all_checks_on', async ($: Engine, on: On) => {
    // Stub the model with the default dispatch text.
    const seen = setUpStubs(on, []);
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // The model is asked once for each of the four checks.
    expect(seen.modelCalls).toBe(4);
});

test('test_given_dispatch_text_can_turn_all_checks_off', async ($: Engine, on: On) => {
    // Stub the model with the all-off dispatch text.
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply(), getYesReply()], getAllOffDispatchText());
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // The model is never asked.
    expect(seen.modelCalls).toBe(0);
});

test('test_unanswered_model_reply_adds_no_context', async ($: Engine, on: On) => {
    // Stub the model so it never answers.
    const seen = setUpStubs(on, [], getAllOnDispatchText(), false);
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // The model is asked and no context is added.
    expect(seen.modelCalls).toBeGreaterThan(0);
    expect(seen.context).toBeUndefined();
});

test('test_team_job_makes_the_chat_a_helper_chat', async ($: Engine, on: On) => {
    // Stub the environment with the team job Planner.
    const seen = setUpStubs(on, [], getAllOnDispatchText(), true, 'empty-reply', 'Planner');
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // The helper chat skips the ask-if-unclear check, so the model is asked three times.
    expect(seen.modelCalls).toBe(3);
});

test('test_no_team_job_keeps_all_four_checks', async ($: Engine, on: On) => {
    // Stub the environment with no team job.
    const seen = setUpStubs(on, [], getAllOnDispatchText(), true, 'empty-reply', undefined);
    // Submit a typed prompt.
    await $.prompt.submit(getTypedPrompt());
    // The model is asked four times.
    expect(seen.modelCalls).toBe(4);
});
