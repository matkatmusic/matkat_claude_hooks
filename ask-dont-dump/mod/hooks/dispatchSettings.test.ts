import { test, expect } from 'claude-code/testing';
import { getDispatchOffText,executeTurnAndWait, setUpCheckerStubs } from './checkerTestHelpers';

test('test_disabled_in_dispatch_json_skips_the_checker', async ($, on) => {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ['yes', 'yes', 'yes'], getDispatchOffText());
    await executeTurnAndWait($);
    expect(modelCalls.count).toBe(0);
    expect(submittedTexts).toHaveLength(0);
});

// test('test_user_dispatch_json_true_overrides_default_false', async ($, on) => {
//     const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ['yes', 'yes', 'yes'], getDispatchOffText(), '{ "enablements": { "ask-dont-dump": { "turn.complete": true } } }');
//     await executeTurnAndWait($);
//     expect(modelCalls.count).toBe(7);
//     expect(submittedTexts).toHaveLength(1);
// });
