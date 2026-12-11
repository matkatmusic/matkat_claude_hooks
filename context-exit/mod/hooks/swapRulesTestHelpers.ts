// test-helpers
export function getSwapDueInput() {
    return { swapMode: 'team', percent: 35, swapPercent: 30, backgroundTaskCount: 0, isSwapStarted: false } as const;
}
