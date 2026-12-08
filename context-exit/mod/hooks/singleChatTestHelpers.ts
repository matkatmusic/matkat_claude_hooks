import type { Hook, On } from 'claude-code';
import type { Engine } from 'claude-code/testing';

export function getSingleChatSwapToastText(): string {
    return 'single chat swap toast text';
}

export function getSingleChatPromptDropReasonText(): string {
    return 'single chat prompt drop reason text';
}

function getSingleChatSwapBlockedNoticeText(): string {
    return '{count} tasks block the swap: {tasks}';
}

function getDispatchWithSingleChatSwap(): string {
    return '{ "debugLoggingEnabled": false, "enablements": { "context-exit": { "turn.complete": true, "classic.Stop": true } }, "values": { "context-exit": { "CLAUDE_HOOKS_CONTEXT_EXIT_WARNING_PERCENTS": "30,50,80", "CLAUDE_HOOKS_CONTEXT_EXIT_SWAP_PERCENT": "30", "CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_SWAP_TOAST": "' + getSingleChatSwapToastText() + '", "CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_SWAP_BLOCKED_NOTICE": "' + getSingleChatSwapBlockedNoticeText() + '", "CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_PROMPT_DROP_REASON": "' + getSingleChatPromptDropReasonText() + '" } } }';
}

export function getSingleChatEnvironment(): Record<string, string> {
    return { CLAUDE_TMUX_NAME: 'bed', CLAUDE_TMUX_CHAT_NUMBER: '1', CLAUDE_TMUX_MODEL: 'haiku', CLAUDE_TMUX_WORK_DIRECTORY: '/work/bed', TMUX_PANE: '%7' };
}

function getEmptyStopResult() {
    return {};
}

function getDispatchFileResult() {
    return { value: getDispatchWithSingleChatSwap() };
}

function getUndefinedValueResult() {
    return { value: undefined };
}

function getSessionIdResult() {
    return { value: 'sess-9' };
}

function getSessionRootResult() {
    return { value: '/work/p' };
}

function getClockNowResult() {
    return { value: Date.UTC(2026, 0, 2, 3, 4, 5) };
}

function getSessionUsageResult() {
    return { value: { startedAt: 0, rateLimits: [], context: { percent: 35, window: 200000 } } };
}

function registerStaticHandlers(on: On) {
    on('classic.Stop', getEmptyStopResult);
    on('fs.read', getDispatchFileResult);
    on('fs.write', getUndefinedValueResult);
    on('session.id', getSessionIdResult);
    on('session.root', getSessionRootResult);
    on('clock.now', getClockNowResult);
    on('session.usage', getSessionUsageResult);
}

function createFsExistsHandler(swapFailedMarker: { exists: boolean }): Hook<'fs.exists'> {
    const getFsExistsValue: Hook<'fs.exists'> = (_$, e) => {
        const isSwapFailedMarkerPath = e.path.includes('/swap-failed/');
        if (isSwapFailedMarkerPath)
            return { value: swapFailedMarker.exists };
        return { value: false };
    };
    return getFsExistsValue;
}

function createEnvGetHandler(environmentValues: Record<string, string>): Hook<'env.get'> {
    const getEnvironmentValue: Hook<'env.get'> = (_$, e) => ({ value: environmentValues[e.name] });
    return getEnvironmentValue;
}

function createProcessRunHandler(runCommands: string[][], runShellExitCode: number): Hook<'process.run'> {
    const storeRunCommand: Hook<'process.run'> = (_$, e) => {
        runCommands.push([...e.argv]);
        const exitCode = e.argv[0] === 'tmux' ? runShellExitCode : 0;
        return { value: { exitCode, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    };
    return storeRunCommand;
}

function createToastHandler(toasts: string[]): Hook<'ui.toast'> {
    const storeToast: Hook<'ui.toast'> = (_$, e) => {
        toasts.push(e.text);
        return { value: undefined };
    };
    return storeToast;
}

function createStatusHandler(statuses: (string | undefined)[]): Hook<'ui.status'> {
    const storeStatus: Hook<'ui.status'> = (_$, e) => {
        statuses.push(e.text);
        return { value: undefined };
    };
    return storeStatus;
}

function createPromptSubmitHandler(submittedTexts: string[]): Hook<'prompt.submit'> {
    const storeSubmittedText: Hook<'prompt.submit'> = (_$, e) => {
        submittedTexts.push(e.text);
        return { text: e.text };
    };
    return storeSubmittedText;
}

export function registerSingleChatSwapWatch($: Engine, on: On, environmentValues: Record<string, string>, runShellExitCode: number) {
    const runCommands: string[][] = [];
    const toasts: string[] = [];
    const statuses: (string | undefined)[] = [];
    const submittedTexts: string[] = [];
    const swapFailedMarker = { exists: false };
    registerStaticHandlers(on);
    on('fs.exists', createFsExistsHandler(swapFailedMarker));
    on('env.get', createEnvGetHandler(environmentValues));
    on('process.run', createProcessRunHandler(runCommands, runShellExitCode));
    on('ui.toast', createToastHandler(toasts));
    on('ui.status', createStatusHandler(statuses));
    on('prompt.submit', createPromptSubmitHandler(submittedTexts));
    return { runCommands, toasts, statuses, submittedTexts, swapFailedMarker };
}

// export { registerSingleChatSwapWatch as watchSingleChatSwap };
