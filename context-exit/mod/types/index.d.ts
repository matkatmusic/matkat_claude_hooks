declare module 'claude-code' {
    interface PluginState {
        'context-exit': { warnedPercent: number; isSwapStarted: boolean }
    }
}
