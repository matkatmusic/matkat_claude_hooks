import { test, expect } from 'claude-code/testing';
import { isSwapDue, getSwapMode, getSwapPercent } from './swapRules';
import { getSwapDueInput } from './swapRulesTestHelpers';

test('isSwapDue is false with no swap mode', () => {
    expect(isSwapDue({ ...getSwapDueInput(), swapMode: undefined })).toBe(false);
});

test('isSwapDue is false when the percent is undefined', () => {
    expect(isSwapDue({ ...getSwapDueInput(), percent: undefined })).toBe(false);
});

test('isSwapDue is false when the percent is below the swap percent', () => {
    expect(isSwapDue({ ...getSwapDueInput(), percent: 29 })).toBe(false);
});

test('isSwapDue is true when the percent equals the swap percent', () => {
    expect(isSwapDue({ ...getSwapDueInput(), percent: 30 })).toBe(true);
});

test('isSwapDue is false with one background task', () => {
    expect(isSwapDue({ ...getSwapDueInput(), backgroundTaskCount: 1 })).toBe(false);
});

test('isSwapDue is false when the swap already started', () => {
    expect(isSwapDue({ ...getSwapDueInput(), isSwapStarted: true })).toBe(false);
});

test('isSwapDue is true when all conditions are met', () => {
    expect(isSwapDue(getSwapDueInput())).toBe(true);
});

test('test_getSwapMode_returns_team_when_the_team_name_is_set', () => {
    expect(getSwapMode('team a', 'bed')).toBe('team');
});

test('test_getSwapMode_returns_single_when_only_the_claude_tmux_name_is_set', () => {
    expect(getSwapMode(undefined, 'bed')).toBe('single');
});

test('test_getSwapMode_returns_undefined_without_both_names', () => {
    expect(getSwapMode(undefined, undefined)).toBe(undefined);
});

test('test_getSwapPercent_uses_the_environment_value_in_single_mode', () => {
    expect(getSwapPercent('single', '5', 30)).toBe(5);
});

test('test_getSwapPercent_uses_the_dispatch_value_without_an_environment_value', () => {
    expect(getSwapPercent('single', undefined, 30)).toBe(30);
});

test('test_getSwapPercent_ignores_the_environment_value_in_team_mode', () => {
    expect(getSwapPercent('team', '5', 30)).toBe(30);
});

test('test_getSwapPercent_throws_for_a_value_that_is_not_a_whole_number', () => {
    expect(getSwapPercent.bind(null, 'single', 'abc', 30)).toThrow(/CLAUDE_TMUX_SWAP_PERCENT/);
});
