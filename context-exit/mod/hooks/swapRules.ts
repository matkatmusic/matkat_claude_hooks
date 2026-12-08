export function getSwapMode(teamName: string | undefined, singleChatName: string | undefined): 'team' | 'single' | undefined {
    if (teamName !== undefined)
        return 'team';
    if (singleChatName !== undefined)
        return 'single';
    return undefined;
}

export function getSwapPercent(swapMode: 'team' | 'single' | undefined, environmentSwapPercent: string | undefined, dispatchSwapPercent: number): number {
    if (swapMode !== 'single')
        return dispatchSwapPercent;
    if (environmentSwapPercent === undefined)
        return dispatchSwapPercent;
    const isWholeNumber = /^\d+$/.test(environmentSwapPercent);
    if (!isWholeNumber)
        throw new Error(`CLAUDE_TMUX_SWAP_PERCENT must be a whole number, not "${environmentSwapPercent}"`);
    return Number(environmentSwapPercent);
}

export function isSwapDue(input: { swapMode: 'team' | 'single' | undefined; percent: number | undefined; swapPercent: number; backgroundTaskCount: number; isSwapStarted: boolean }): boolean {
    if (input.swapMode === undefined)
        return false;
    if (input.percent === undefined)
        return false;
    if (input.percent < input.swapPercent)
        return false;
    if (input.backgroundTaskCount > 0)
        return false;
    if (input.isSwapStarted)
        return false;
    return true;
}
