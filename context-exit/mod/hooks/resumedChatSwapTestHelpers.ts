// test-helpers A resumed chat has no CLAUDE_TMUX_* values. It keeps the live pane of the tmux it runs in.
export function getResumedChatEnvironment(): Record<string, string> {
    return { TMUX_PANE: '%7' };
}

export function getSavedValuesText(swapPercent: string): string {
    return JSON.stringify({ CLAUDE_TMUX_NAME: 'bed', CLAUDE_TMUX_CHAT_NUMBER: '4', CLAUDE_TMUX_MODEL: 'haiku', CLAUDE_TMUX_WORK_DIRECTORY: '/work/bed', CLAUDE_TMUX_SWAP_PERCENT: swapPercent, TMUX_PANE: '%99' });
}
