import { test, expect } from 'claude-code/testing';
import { getCannotSwapNoticeText, getSingleChatPromptDropReasonText, registerSingleChatSwapWatch } from './singleChatTestHelpers';
import { getStopEvent, listCommandsRunWith } from './swapTestHelpers';
import { getResumedChatEnvironment, getSavedValuesText } from './resumedChatSwapTestHelpers';

test('test_resumed_chat_without_team_name_reads_its_saved_swap_mode', async ($, on) => {
    // Setup: a resumed chat at 35 percent with saved values.
    const { runCommands, toasts } = registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0, 35, getSavedValuesText('30'));
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // The single chat swap starts with the saved values, and no cannot-swap notice shows.
    const swapCommands = listCommandsRunWith(runCommands, 'tmux');
    expect(swapCommands).toHaveLength(1);
    expect(swapCommands[0]![3]).toContain("swapSingleChat.ts 'bed' '4' 'haiku' '/work/bed'");
    expect(toasts).not.toContain(getCannotSwapNoticeText());
});

test('test_resumed_chat_uses_the_live_pane_not_the_saved_pane', async ($, on) => {
    // Setup: the saved file holds an old pane, and the chat now runs in pane %7.
    const { runCommands } = registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0, 35, getSavedValuesText('30'));
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // The swap command names the live pane, not the saved one.
    const swapCommand = listCommandsRunWith(runCommands, 'tmux')[0]![3]!;
    expect(swapCommand).toContain("'%7'");
    expect(swapCommand).not.toContain("'%99'");
});

test('test_resumed_chat_uses_its_saved_swap_percent', async ($, on) => {
    // Setup: a resumed chat at 35 percent whose saved swap percent is 40.
    const { runCommands } = registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0, 35, getSavedValuesText('40'));
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // No swap starts.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(0);
});

test('test_chat_without_saved_values_gets_no_swap_mode', async ($, on) => {
    // Setup: a chat in tmux with no claude-tmux values and no saved file.
    const { runCommands, toasts } = registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0);
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // No swap starts and no notice shows.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(0);
    expect(toasts).toEqual([]);
});

test('test_resumed_chat_outside_tmux_gets_no_swap_and_the_cannot_swap_notice', async ($, on) => {
    // Setup: a chat with saved values, resumed outside tmux.
    const { runCommands, toasts } = registerSingleChatSwapWatch($, on, {}, 0, 35, getSavedValuesText('30'));
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // No swap starts, and the cannot-swap notice shows.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(0);
    expect(toasts).toEqual([getCannotSwapNoticeText()]);
});

test('test_a_user_prompt_after_the_swap_of_a_resumed_chat_started_is_dropped', async ($, on) => {
    // Setup: a resumed chat that started its swap.
    registerSingleChatSwapWatch($, on, getResumedChatEnvironment(), 0, 35, getSavedValuesText('30'));
    await $.classic.Stop(getStopEvent());
    // Action: the user sends a prompt.
    const result = await $.prompt.submit({ text: 'one more thing', wait: false, origin: { kind: 'composer' } });
    // The chat drops the prompt, as a claude-tmux chat does.
    expect(result.drop).toBe(getSingleChatPromptDropReasonText());
});
