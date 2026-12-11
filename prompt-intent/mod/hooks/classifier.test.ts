import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getAllOnDispatchText, getNoReply, getTypedPrompt, setUpStubs } from './testStubs';

test('test_two_items_are_listed_in_the_context', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, ['{"yes": ["the save button does", "also the load menu is"]}', getNoReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.context).toHaveLength(1);
    expect(seen.context?.[0]).toContain('"the save button does"');
    expect(seen.context?.[0]).toContain('"also the load menu is"');
});

// The engine skips a hook that throws, so a thrown error shows as a prompt with no context.
test('test_bad_json_makes_the_hook_throw_and_adds_no_context', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, ['yes, a bug', getNoReply(), getNoReply()]);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.modelCalls).toBeGreaterThan(0);
    expect(seen.context).toBeUndefined();
});

// The engine skips a hook that throws, so a thrown error shows as a prompt with no context.
test('test_model_with_no_answer_makes_the_hook_throw_and_adds_no_context', async ($: Engine, on: On) => {
    const seen = setUpStubs(on, [], getAllOnDispatchText(), false);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.modelCalls).toBeGreaterThan(0);
    expect(seen.context).toBeUndefined();
});
