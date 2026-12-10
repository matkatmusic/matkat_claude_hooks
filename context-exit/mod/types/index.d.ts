// eslint-disable-next-line no-restricted-syntax -- module augmentation has no form the top-level rule allows
declare module 'claude-code' {
    interface PluginState {
        'context-exit': { warnedPercent: number; isSwapStarted: boolean; isCannotSwapNotified: boolean }
    }
}
