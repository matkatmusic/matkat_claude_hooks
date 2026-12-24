// test-helpers
type OnRegistrar = (eventName: string, handler: (...handlerArguments: never[]) => unknown) => void;
interface Toast { text: string; timeoutMs?: number }
interface ContextState { percent: number; tmuxPane?: string }

export function getAnswer() {
    return { answer: 'done', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as const;
}

export function getDispatchWithPercents(): string {
    return '{ "debugLoggingEnabled": false, "enablements": { "context-exit": { "turn.complete": true } }, "values": { "context-exit": { "CLAUDE_HOOKS_CONTEXT_EXIT_WARNING_PERCENTS": "30,50,80" } } }';
}

function getUserFileExists(userText: string | undefined) {
    return { value: userText !== undefined };
}

function readFsFile(userText: string | undefined, dispatchText: string, _$: unknown, e: { path: string }) {
    const isUserFile = e.path.endsWith('user-dispatch.json');
    if (isUserFile)
        return { value: userText };
    return { value: dispatchText };
}

function getSessionUsage(context: ContextState) {
    return { value: { startedAt: 0, rateLimits: [], context: { percent: context.percent, window: 200000 } } };
}

function pushToast(toasts: Toast[], _$: unknown, e: Toast) {
    toasts.push({ text: e.text, timeoutMs: e.timeoutMs });
    return { value: undefined };
}

// no pane value: the chat is outside tmux
function getEnvironmentValue(context: ContextState) {
    return { value: context.tmuxPane };
}

function getAnswerText(_$: unknown, e: { answer: string }) {
    return { text: e.answer };
}

export function registerContextWatch($: unknown, on: OnRegistrar, startPercent: number, dispatchText = getDispatchWithPercents(), userText?: string) {
    const toasts: Toast[] = [];
    const context: ContextState = { percent: startPercent };
    on('fs.exists', getUserFileExists.bind(null, userText));
    on('fs.read', readFsFile.bind(null, userText, dispatchText));
    on('session.usage', getSessionUsage.bind(null, context));
    on('ui.toast', pushToast.bind(null, toasts));
    on('turn.complete', getAnswerText);
    on("env.get", getEnvironmentValue.bind(null, context));
    return { toasts, context };
}

