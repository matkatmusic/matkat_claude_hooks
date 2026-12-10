import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getSingleChatEnvironment, registerSingleChatSwapWatch } from './singleChatTestHelpers';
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

test('test_startSwapOnStop_shows_a_notice_when_only_background_tasks_block_the_swap', assertNoticeShownWhenOnlyBackgroundTasksBlockSwap);
test('test_startSwapOnStop_shows_no_notice_below_the_swap_percent', assertNoNoticeShownBelowSwapPercent);
