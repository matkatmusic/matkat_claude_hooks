import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getCannotSwapNoticeText, getSingleChatPromptDropReasonText, registerSingleChatSwapWatch } from './singleChatTestHelpers';
import { getStopEvent, listCommandsRunWith } from './swapTestHelpers';

// A resumed chat has no CLAUDE_TMUX_* values. It keeps the live pane of the tmux it runs in.
function getResumedChatEnvironment(): Record<string, string> {
    return { TMUX_PANE: '%7' };
}

function getSavedValuesText(swapPercent: string): string {
    return JSON.stringify({ CLAUDE_TMUX_NAME: 'bed', CLAUDE_TMUX_CHAT_NUMBER: '4', CLAUDE_TMUX_MODEL: 'haiku', CLAUDE_TMUX_WORK_DIRECTORY: '/work/bed', CLAUDE_TMUX_SWAP_PERCENT: swapPercent, TMUX_PANE: '%99' });
}

async function assertResumedChatReadsItsSavedSwapMode($: Engine, on: On) {
    // Setup: a resumed chat at 35 percent with saved values.
    const { runCommands, toasts } = registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0, 35, getSavedValuesText('30'));
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // The single chat swap starts with the saved values, and no cannot-swap notice shows.
    const swapCommands = listCommandsRunWith(runCommands, 'tmux');
    expect(swapCommands).toHaveLength(1);
    expect(swapCommands[0]![3]).toContain("swapSingleChat.ts 'bed' '4' 'haiku' '/work/bed'");
    expect(toasts).not.toContain(getCannotSwapNoticeText());
}

async function assertResumedChatUsesTheLivePane($: Engine, on: On) {
    // Setup: the saved file holds an old pane, and the chat now runs in pane %7.
    const { runCommands } = registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0, 35, getSavedValuesText('30'));
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // The swap command names the live pane, not the saved one.
    const swapCommand = listCommandsRunWith(runCommands, 'tmux')[0]![3]!;
    expect(swapCommand).toContain("'%7'");
    expect(swapCommand).not.toContain("'%99'");
}

async function assertResumedChatUsesItsSavedSwapPercent($: Engine, on: On) {
    // Setup: a resumed chat at 35 percent whose saved swap percent is 40.
    const { runCommands } = registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0, 35, getSavedValuesText('40'));
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // No swap starts.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(0);
}

async function assertChatWithoutSavedValuesGetsNoSwapMode($: Engine, on: On) {
    // Setup: a chat in tmux with no claude-tmux values and no saved file.
    const { runCommands, toasts } = registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0);
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // No swap starts and no notice shows.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(0);
    expect(toasts).toEqual([]);
}

async function assertResumedChatOutsideTmuxGetsNoSwapAndTheNotice($: Engine, on: On) {
    // Setup: a chat with saved values, resumed outside tmux.
    const { runCommands, toasts } = registerSingleChatSwapWatch($, on, {}, 0, 35, getSavedValuesText('30'));
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // No swap starts, and the cannot-swap notice shows.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(0);
    expect(toasts).toEqual([getCannotSwapNoticeText()]);
}

async function assertUserPromptAfterTheSwapOfAResumedChatStartedIsDropped($: Engine, on: On) {
    // Setup: a resumed chat that started its swap.
    registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0, 35, getSavedValuesText('30'));
    await $.classic.Stop(getStopEvent());
    // Action: the user sends a prompt.
    const result = await $.prompt.submit({ text: 'one more thing', wait: false, origin: { kind: 'composer' } });
    // The chat drops the prompt, as a claude-tmux chat does.
    expect(result.drop).toBe(getSingleChatPromptDropReasonText());
}

test('test_resumed_chat_without_team_name_reads_its_saved_swap_mode', assertResumedChatReadsItsSavedSwapMode);
test('test_resumed_chat_uses_the_live_pane_not_the_saved_pane', assertResumedChatUsesTheLivePane);
test('test_resumed_chat_uses_its_saved_swap_percent', assertResumedChatUsesItsSavedSwapPercent);
test('test_chat_without_saved_values_gets_no_swap_mode', assertChatWithoutSavedValuesGetsNoSwapMode);
test('test_resumed_chat_outside_tmux_gets_no_swap_and_the_cannot_swap_notice', assertResumedChatOutsideTmuxGetsNoSwapAndTheNotice);
test('test_a_user_prompt_after_the_swap_of_a_resumed_chat_started_is_dropped', assertUserPromptAfterTheSwapOfAResumedChatStartedIsDropped);
