import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { Hook, On } from 'claude-code';
import { getSingleChatEnvironment, getSingleChatPromptDropReasonText, getSingleChatSwapToastText, registerSingleChatSwapWatch } from './singleChatTestHelpers';
import { getStopEvent, registerSwapWatch } from './swapTestHelpers';

async function sendPrompt($: Engine, text: string) {
    return await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } });
}

function listTmuxCommands(runCommands: string[][]): string[][] {
    const tmuxCommands: string[][] = [];
    for (const command of runCommands) {
        const isTmuxCommand = command[0] === 'tmux';
        if (isTmuxCommand)
            tmuxCommands.push(command);
    }
    return tmuxCommands;
}

async function assertStopBelowEnvironmentSwapPercentStartsNoSwap($: Engine, on: On) {
    const { runCommands } = registerSingleChatSwapWatch($, on, { ...getSingleChatEnvironment(), CLAUDE_TMUX_SWAP_PERCENT: '40' }, 0);
    await $.classic.Stop(getStopEvent());
    const tmuxCommands = listTmuxCommands(runCommands);
    expect(tmuxCommands).toHaveLength(0);
}

async function assertSwapCommandPassesEnvironmentSwapPercentAsSeventhArgument($: Engine, on: On) {
    const { runCommands } = registerSingleChatSwapWatch($, on, { ...getSingleChatEnvironment(), CLAUDE_TMUX_SWAP_PERCENT: '5' }, 0);
    await $.classic.Stop(getStopEvent());
    const tmuxCommands = listTmuxCommands(runCommands);
    expect(tmuxCommands[0]![3]).toContain("swapSingleChat.ts 'bed' '1' 'haiku' '/work/bed' '%7' 'sess-9' '5'");
    expect(tmuxCommands[0]![3]).toContain("swapSingleChatFailed.ts 'bed' '1' 'haiku' '/work/bed' '%7' 'sess-9' '5'");
}

async function assertSwapCommandPassesEmptySeventhArgumentWithoutEnvironmentValue($: Engine, on: On) {
    const { runCommands } = registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    await $.classic.Stop(getStopEvent());
    const tmuxCommands = listTmuxCommands(runCommands);
    expect(tmuxCommands[0]![3]).toContain("swapSingleChat.ts 'bed' '1' 'haiku' '/work/bed' '%7' 'sess-9' ''");
}

async function assertStopAboveSwapPercentStartsSwapSingleChatWithSixArguments($: Engine, on: On) {
    const { runCommands } = registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    await $.classic.Stop(getStopEvent());
    const tmuxCommands = listTmuxCommands(runCommands);
    expect(tmuxCommands).toHaveLength(1);
    expect(tmuxCommands[0]!.slice(0, 3)).toEqual(['tmux', 'run-shell', '-b']);
    expect(tmuxCommands[0]![3]).toContain("claude-tmux/individualSession/swapSingleChat.ts 'bed' '1' 'haiku' '/work/bed' '%7' 'sess-9'");
}

async function assertSwapCommandRunsSwapSingleChatFailedWithSameArguments($: Engine, on: On) {
    const { runCommands } = registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    await $.classic.Stop(getStopEvent());
    const tmuxCommands = listTmuxCommands(runCommands);
    expect(tmuxCommands[0]![3]).toContain('|| bun');
    expect(tmuxCommands[0]![3]).toContain("swapSingleChatFailed.ts 'bed' '1' 'haiku' '/work/bed' '%7' 'sess-9'");
}

async function assertStopAboveSwapPercentShowsSwapToast($: Engine, on: On) {
    const { toasts } = registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    await $.classic.Stop(getStopEvent());
    expect(toasts).toEqual([getSingleChatSwapToastText()]);
}

async function assertFailedRunShellLetsNextStopTryAgain($: Engine, on: On) {
    const { runCommands } = registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 1);
    await $.classic.Stop(getStopEvent());
    await $.classic.Stop(getStopEvent());
    const tmuxCommands = listTmuxCommands(runCommands);
    expect(tmuxCommands).toHaveLength(2);
}

async function assertStopWithoutPaneValueStartsNoSwap($: Engine, on: On) {
    const { TMUX_PANE: _unusedPane, ...environmentWithoutPane } = getSingleChatEnvironment();
    const { runCommands } = registerSingleChatSwapWatch($, on, environmentWithoutPane, 0);
    await $.classic.Stop(getStopEvent());
    const tmuxCommands = listTmuxCommands(runCommands);
    expect(tmuxCommands).toHaveLength(0);
}

async function assertUserPromptAfterSwapStartedIsDropped($: Engine, on: On) {
    const { submittedTexts } = registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    await $.classic.Stop(getStopEvent());
    const result = await sendPrompt($, 'fix the bug');
    expect(result.drop).toBe(getSingleChatPromptDropReasonText());
    expect(submittedTexts).toEqual([]);
}

async function assertSlashCommandAfterSwapStartedPasses($: Engine, on: On) {
    registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    await $.classic.Stop(getStopEvent());
    const result = await sendPrompt($, '/exit');
    expect(result.drop).toBe(undefined);
}

async function assertUserPromptAfterFailedSwapPasses($: Engine, on: On) {
    const { swapFailedMarker } = registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    await $.classic.Stop(getStopEvent());
    swapFailedMarker.exists = true;
    const result = await sendPrompt($, '[claude-tmux] The swap failed');
    expect(result.drop).toBe(undefined);
}

async function assertUserPromptBeforeSwapStartsPasses($: Engine, on: On) {
    registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    const result = await sendPrompt($, 'fix the bug');
    expect(result.drop).toBe(undefined);
}

async function assertUserPromptAfterSwapStartedInTeamChatPasses($: Engine, on: On) {
    registerSwapWatch($, on, 'team a');
    const getPromptResult: Hook<'prompt.submit'> = (_$, e) => ({ text: e.text });
    on('prompt.submit', getPromptResult);
    await $.classic.Stop(getStopEvent());
    const result = await sendPrompt($, 'fix the bug');
    expect(result.drop).toBe(undefined);
}

test('test_a_Stop_below_the_environment_swap_percent_in_a_claude_tmux_chat_starts_no_swap', assertStopBelowEnvironmentSwapPercentStartsNoSwap);
test('test_the_single_chat_swap_command_passes_the_environment_swap_percent_as_the_seventh_argument', assertSwapCommandPassesEnvironmentSwapPercentAsSeventhArgument);
test('test_the_single_chat_swap_command_passes_an_empty_seventh_argument_without_an_environment_value', assertSwapCommandPassesEmptySeventhArgumentWithoutEnvironmentValue);
test('test_a_Stop_above_the_swap_percent_in_a_claude_tmux_chat_starts_swapSingleChat_with_six_arguments', assertStopAboveSwapPercentStartsSwapSingleChatWithSixArguments);
test('test_the_single_chat_swap_command_runs_swapSingleChatFailed_with_the_same_arguments', assertSwapCommandRunsSwapSingleChatFailedWithSameArguments);
test('test_a_Stop_above_the_swap_percent_in_a_claude_tmux_chat_shows_the_swap_toast', assertStopAboveSwapPercentShowsSwapToast);
test('test_a_failed_run_shell_in_a_claude_tmux_chat_lets_the_next_Stop_try_again', assertFailedRunShellLetsNextStopTryAgain);
test('test_a_Stop_in_a_claude_tmux_chat_without_a_pane_value_starts_no_swap', assertStopWithoutPaneValueStartsNoSwap);
test('test_a_user_prompt_after_the_swap_started_in_a_claude_tmux_chat_is_dropped', assertUserPromptAfterSwapStartedIsDropped);
test('test_a_slash_command_after_the_swap_started_in_a_claude_tmux_chat_passes', assertSlashCommandAfterSwapStartedPasses);
test('test_a_user_prompt_after_a_failed_swap_in_a_claude_tmux_chat_passes', assertUserPromptAfterFailedSwapPasses);
test('test_a_user_prompt_before_the_swap_starts_in_a_claude_tmux_chat_passes', assertUserPromptBeforeSwapStartsPasses);
test('test_a_user_prompt_after_the_swap_started_in_a_team_chat_passes', assertUserPromptAfterSwapStartedInTeamChatPasses);
