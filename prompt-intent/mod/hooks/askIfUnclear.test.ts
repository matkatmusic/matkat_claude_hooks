import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getAllOffDispatchText, getNoReply, getPluginPrompt, getTypedPrompt, getYesReply, setUpStubs } from './testStubs';
import { getAllOnWithDirectorDispatchText, getAskSentence } from './askIfUnclearTestHelpers';

test('test_ask_if_unclear_yes_appends_the_sentence_to_the_text', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply(), getYesReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(`${getTypedPrompt().text} \n\n${getAskSentence()}`);
    expect(seen.context).toBeUndefined();
});

test('test_ask_if_unclear_yes_keeps_other_context', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, [getYesReply(), getNoReply(), getNoReply(), getYesReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(`${getTypedPrompt().text} \n\n${getAskSentence()}`);
    expect(seen.context).toHaveLength(1);
});

test('test_ask_if_unclear_no_leaves_the_text_alone', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(getTypedPrompt().text);
});

test('test_ask_if_unclear_disabled_leaves_the_text_alone', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply(), getYesReply()], getAllOffDispatchText());
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(getTypedPrompt().text);
});

test('test_ask_if_unclear_skips_plugin_origin_prompt', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, [getYesReply(), getYesReply(), getYesReply(), getYesReply()]);
    await $.prompt.submit(getPluginPrompt());
    expect(seen.text).toBe(getPluginPrompt().text);
});

test('test_ask_if_unclear_skips_a_helper_chat_in_a_team', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply(), getYesReply()], getAllOnWithDirectorDispatchText(), true, 'empty-reply', 'Planner');
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(getTypedPrompt().text);
    expect(seen.modelCalls).toBe(3);
});

test('test_ask_if_unclear_still_applies_in_the_director_chat', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, [getNoReply(), getNoReply(), getNoReply(), getYesReply()], getAllOnWithDirectorDispatchText(), true, 'empty-reply', 'Director');
    await $.prompt.submit(getTypedPrompt());
    expect(seen.text).toBe(`${getTypedPrompt().text} \n\n${getAskSentence()}`);
});
