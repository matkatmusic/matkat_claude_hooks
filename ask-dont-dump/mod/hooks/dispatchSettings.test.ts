import { test, expect } from 'claude-code/testing';
import { getDispatchOffText,executeTurnAndWait, setUpCheckerStubs } from './checkerTestHelpers';

async function assertDisabledInDispatchJsonSkipsTheChecker($: any, on: any) {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ['yes', 'yes', 'yes'], getDispatchOffText());
    await executeTurnAndWait($);
    expect(modelCalls.count).toBe(0);
    expect(submittedTexts).toHaveLength(0);
}

async function assertUserDispatchJsonTrueOverridesDefaultFalse($: any, on: any) {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, ['yes', 'yes', 'yes'], getDispatchOffText(), '{ "enablements": { "ask-dont-dump": { "turn.complete": true } } }');
    await executeTurnAndWait($);
    expect(modelCalls.count).toBe(7);
    expect(submittedTexts).toHaveLength(1);
}

test('test_disabled_in_dispatch_json_skips_the_checker', assertDisabledInDispatchJsonSkipsTheChecker);

test('test_user_dispatch_json_true_overrides_default_false', assertUserDispatchJsonTrueOverridesDefaultFalse);
