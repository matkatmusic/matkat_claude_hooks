import { test, expect } from 'claude-code/testing';
import { isSwapDue, getSwapMode, getSwapPercent } from './swapRules';

function getSwapDueInput() {
    return { swapMode: 'team', percent: 35, swapPercent: 30, backgroundTaskCount: 0, isSwapStarted: false } as const;
}

function assertSwapIsNotDueWithNoSwapMode() {
    expect(isSwapDue({ ...getSwapDueInput(), swapMode: undefined })).toBe(false);
}

function assertSwapIsNotDueWhenPercentIsUndefined() {
    expect(isSwapDue({ ...getSwapDueInput(), percent: undefined })).toBe(false);
}

function assertSwapIsNotDueWhenPercentIsBelowSwapPercent() {
    expect(isSwapDue({ ...getSwapDueInput(), percent: 29 })).toBe(false);
}

function assertSwapIsDueWhenPercentEqualsSwapPercent() {
    expect(isSwapDue({ ...getSwapDueInput(), percent: 30 })).toBe(true);
}

function assertSwapIsNotDueWithOneBackgroundTask() {
    expect(isSwapDue({ ...getSwapDueInput(), backgroundTaskCount: 1 })).toBe(false);
}

function assertSwapIsNotDueWhenSwapAlreadyStarted() {
    expect(isSwapDue({ ...getSwapDueInput(), isSwapStarted: true })).toBe(false);
}

function assertSwapIsDueWhenAllConditionsAreMet() {
    expect(isSwapDue(getSwapDueInput())).toBe(true);
}

function assertSwapModeIsTeamWhenTeamNameIsSet() {
    expect(getSwapMode('team a', 'bed')).toBe('team');
}

function assertSwapModeIsSingleWhenOnlyClaudeTmuxNameIsSet() {
    expect(getSwapMode(undefined, 'bed')).toBe('single');
}

function assertSwapModeIsUndefinedWithoutBothNames() {
    expect(getSwapMode(undefined, undefined)).toBe(undefined);
}

function assertSwapPercentUsesEnvironmentValueInSingleMode() {
    expect(getSwapPercent('single', '5', 30)).toBe(5);
}

function assertSwapPercentUsesDispatchValueWithoutEnvironmentValue() {
    expect(getSwapPercent('single', undefined, 30)).toBe(30);
}

function assertSwapPercentIgnoresEnvironmentValueInTeamMode() {
    expect(getSwapPercent('team', '5', 30)).toBe(30);
}

function callGetSwapPercentWithTextThatIsNotAWholeNumber() {
    return getSwapPercent('single', 'abc', 30);
}

function assertSwapPercentThrowsForValueThatIsNotAWholeNumber() {
    expect(callGetSwapPercentWithTextThatIsNotAWholeNumber).toThrow(/CLAUDE_TMUX_SWAP_PERCENT/);
}

test('isSwapDue is false with no swap mode', assertSwapIsNotDueWithNoSwapMode);
test('isSwapDue is false when the percent is undefined', assertSwapIsNotDueWhenPercentIsUndefined);
test('isSwapDue is false when the percent is below the swap percent', assertSwapIsNotDueWhenPercentIsBelowSwapPercent);
test('isSwapDue is true when the percent equals the swap percent', assertSwapIsDueWhenPercentEqualsSwapPercent);
test('isSwapDue is false with one background task', assertSwapIsNotDueWithOneBackgroundTask);
test('isSwapDue is false when the swap already started', assertSwapIsNotDueWhenSwapAlreadyStarted);
test('isSwapDue is true when all conditions are met', assertSwapIsDueWhenAllConditionsAreMet);
test('test_getSwapMode_returns_team_when_the_team_name_is_set', assertSwapModeIsTeamWhenTeamNameIsSet);
test('test_getSwapMode_returns_single_when_only_the_claude_tmux_name_is_set', assertSwapModeIsSingleWhenOnlyClaudeTmuxNameIsSet);
test('test_getSwapMode_returns_undefined_without_both_names', assertSwapModeIsUndefinedWithoutBothNames);
test('test_getSwapPercent_uses_the_environment_value_in_single_mode', assertSwapPercentUsesEnvironmentValueInSingleMode);
test('test_getSwapPercent_uses_the_dispatch_value_without_an_environment_value', assertSwapPercentUsesDispatchValueWithoutEnvironmentValue);
test('test_getSwapPercent_ignores_the_environment_value_in_team_mode', assertSwapPercentIgnoresEnvironmentValueInTeamMode);
test('test_getSwapPercent_throws_for_a_value_that_is_not_a_whole_number', assertSwapPercentThrowsForValueThatIsNotAWholeNumber);
