import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getCannotSwapNoticeText, getSingleChatEnvironment, registerSingleChatSwapWatch } from './singleChatTestHelpers';
import { getStopEvent, listCommandsRunWith } from './swapTestHelpers';

function getWaitLoopTask() {
    return { id: 'b1', type: 'shell', status: 'running', description: 'wait loop', command: 'while true; do sleep 1; done' } as const;
}

async function assertNoticeShownWhenOnlyBackgroundTasksBlockSwap($: Engine, on: On) {
    // Setup: a claude-tmux chat at 35 percent, above the swap percent of 30.
    const { runCommands, toasts, statuses } = registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    // Action: the chat stops while one background task named "wait loop" still runs.
    await $.classic.Stop({ ...getStopEvent(), background_tasks: [getWaitLoopTask()] });
    // The toast and the status line both name the blocking task.
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toContain('wait loop');
    expect(statuses).toHaveLength(1);
    expect(statuses[0]).toContain('wait loop');
    // The swap does not start.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(0);
}

async function assertNoNoticeShownBelowSwapPercent($: Engine, on: On) {
    // Setup: a claude-tmux chat at 35 percent, below the swap percent of 40.
    const { runCommands, toasts, statuses } = registerSingleChatSwapWatch($, on, { ...getSingleChatEnvironment(), CLAUDE_TMUX_SWAP_PERCENT: '40' }, 0);
    // Action: the chat stops while one background task still runs.
    await $.classic.Stop({ ...getStopEvent(), background_tasks: [getWaitLoopTask()] });
    // No toast and no status line show.
    expect(toasts).toEqual([]);
    expect(statuses).toEqual([]);
    // The swap does not start.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(0);
}

async function assertChatWithoutTmuxGetsNoSwapAndOneCannotSwapNotice($: Engine, on: On) {
    // Setup: a chat with no tmux values at 35 percent, above the swap percent of 30.
    const { runCommands, toasts, statuses } = registerSingleChatSwapWatch($, on, {}, 0);
    // Action: two turns of the chat end.
    await $.classic.Stop(getStopEvent());
    await $.classic.Stop(getStopEvent());
    // The notice shows one time, as a toast and on the status line.
    expect(toasts).toEqual([getCannotSwapNoticeText()]);
    expect(statuses).toEqual([getCannotSwapNoticeText()]);
    // No swap starts.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(0);
}

async function assertChatWithoutTmuxBelowSwapPercentGetsNoNotice($: Engine, on: On) {
    // Setup: a chat with no tmux values at 29 percent, below the swap percent of 30.
    const { toasts } = registerSingleChatSwapWatch($, on, {}, 0, 29);
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // No notice shows.
    expect(toasts).toEqual([]);
}

async function assertTmuxChatWithoutClaudeTmuxNameGetsNoCannotSwapNotice($: Engine, on: On) {
    // Setup: a chat inside tmux that has no claude-tmux values, above the swap percent.
    const { toasts } = registerSingleChatSwapWatch($, on, { TMUX_PANE: '%7' }, 0);
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // No notice shows: this chat is inside tmux.
    expect(toasts).toEqual([]);
}

async function assertChatStartedByClaudeTmuxKeepsItsSwapMode($: Engine, on: On) {
    // Setup: a claude-tmux chat above the swap percent.
    const { runCommands, toasts } = registerSingleChatSwapWatch($, on, getSingleChatEnvironment(), 0);
    // Action: the chat stops.
    await $.classic.Stop(getStopEvent());
    // The single chat swap starts, and no cannot-swap notice shows.
    expect(listCommandsRunWith(runCommands, 'tmux')).toHaveLength(1);
    expect(toasts).not.toContain(getCannotSwapNoticeText());
}

test('test_chat_without_tmux_gets_no_swap_and_one_cannot_swap_notice', assertChatWithoutTmuxGetsNoSwapAndOneCannotSwapNotice);
test('test_chat_without_tmux_below_the_swap_percent_gets_no_notice', assertChatWithoutTmuxBelowSwapPercentGetsNoNotice);
test('test_tmux_chat_without_claude_tmux_name_gets_no_cannot_swap_notice', assertTmuxChatWithoutClaudeTmuxNameGetsNoCannotSwapNotice);
test('test_chat_started_by_claude_tmux_keeps_its_swap_mode', assertChatStartedByClaudeTmuxKeepsItsSwapMode);
test('test_startSwapOnStop_shows_a_notice_when_only_background_tasks_block_the_swap', assertNoticeShownWhenOnlyBackgroundTasksBlockSwap);
test('test_startSwapOnStop_shows_no_notice_below_the_swap_percent', assertNoNoticeShownBelowSwapPercent);
