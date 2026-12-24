import type { Register, Hook, EngineInterface } from 'claude-code';
import { logAndRethrowHookFailure, wrapNextForDebugLog } from './logHookFailure';
import { getPluginName, getToastMilliseconds, getDispatcherDir, isEventEnabled, readValue } from './dispatchSettings';
import { isSingleChatPromptBlocked } from './singleChatSwap';
import { launchSwapOnStop } from './swapOnStop';
import { launchModSendTimer } from './modSender';

type TurnCompleteEvent = Parameters<Hook<'turn.complete'>>[1];

class HandoffTurn {
    private static instance: HandoffTurn | undefined = undefined;
    public isActive = false;

    private constructor() {}

    public static getInstance(): HandoffTurn {
        if (HandoffTurn.instance === undefined)
            HandoffTurn.instance = new HandoffTurn();
        return HandoffTurn.instance;
    }
}

function getWarningPercentsKey(): string {
    return 'CLAUDE_HOOKS_CONTEXT_EXIT_WARNING_PERCENTS';
}

function getSingleChatPromptDropReasonKey(): string {
    return 'CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_PROMPT_DROP_REASON';
}


async function getStopHooksOffMarkerPath($: EngineInterface): Promise<string> {
    const sessionId = await $.session.id();
    return `${$.plugin.root}/${getDispatcherDir()}/stop-hooks-off/${sessionId}`;
}

const writeStopHooksOffMarkerOnHandoffPrompt: Hook<'prompt.submit'> = async ($, e, next) => {
    const isShortHandoffPrompt = e.text.startsWith('/handoff-state');
    const isLongHandoffPrompt = e.text.startsWith('/matkat-hooks:handoff-state');
    const isHandoffPrompt = isShortHandoffPrompt || isLongHandoffPrompt;
    if (!isHandoffPrompt)
        return next(e);
    await $.fs.write(await getStopHooksOffMarkerPath($), '');
    HandoffTurn.getInstance().isActive = true;
    return next(e);
};

const launchModSendOnSessionStart: Hook<'session.start'> = async ($, e, next) => {
    const started = await next(e);
    launchModSendTimer($);
    return started;
};

async function removeStopHooksOffMarkerAfterHandoffTurn($: EngineInterface, e: TurnCompleteEvent): Promise<void> {
    const isMainTurn = e.agentId === undefined;
    const isHandoffTurnActive = HandoffTurn.getInstance().isActive;
    const isMainHandoffTurn = isMainTurn && isHandoffTurnActive;
    if (!isMainHandoffTurn)
        return;
    HandoffTurn.getInstance().isActive = false;
    await $.process.run(['rm', '-f', await getStopHooksOffMarkerPath($)]);
}

async function findCrossedWarningPercent($: EngineInterface, percent: number): Promise<number> {
    const percentsText = await readValue($, getPluginName(), getWarningPercentsKey());
    let crossedPercent = 0;
    for (const warningPercentText of String(percentsText).split(',')) {
        const warningPercent = Number(warningPercentText);
        if (percent >= warningPercent)
            crossedPercent = warningPercent;
    }
    return crossedPercent;
}

function notifyContextWarning($: EngineInterface, crossedPercent: number): void {
    const message = `Performance degrades after context goes above ${crossedPercent}%. Consider exiting the session and starting a new one. Run /matkat-hooks:handoff-state to hand off.`;
    $.ui.toast(message, { timeoutMs: getToastMilliseconds() });
    $.ui.status(message);
}

async function notifyWhenContextCrossesNewLevel($: EngineInterface, percent: number): Promise<void> {
    const warnedPercentRef = { plugin: 'context-exit', key: 'warnedPercent' } as const;
    const { value: warnedPercent = 0 } = await $.state.get(warnedPercentRef);
    const crossedPercent = await findCrossedWarningPercent($, percent);
    const isNewLevel = crossedPercent > warnedPercent;
    if (!isNewLevel)
        return;
    await $.state.set(warnedPercentRef, crossedPercent);
    notifyContextWarning($, crossedPercent);
}

// the helper pool reads this pane option to reuse or close the chat
async function storeContextPercentOnPane($: EngineInterface, e: TurnCompleteEvent, percent: number): Promise<void> {
    if (e.agentId !== undefined)
        return;
    const tmuxPane = await $.env.get("TMUX_PANE");
    if (tmuxPane === undefined)
        return;
    const stored = await $.process.run(["tmux", "set-option", "-p", "-t", tmuxPane, "@context_percent", String(percent)]);
    if (stored.exitCode !== 0)
        throw new Error(stored.stderr);
}

const reportContextUsageOnTurnComplete: Hook<'turn.complete'> = async ($, e, next) => {
    await removeStopHooksOffMarkerAfterHandoffTurn($, e);
    const enabled = await isEventEnabled($, getPluginName(), 'turn.complete');
    if (!enabled)
        return next(e);
    const usage = await $.session.usage();
    const percent = usage.context.percent;
    if (percent === undefined)
        return next(e);
    await storeContextPercentOnPane($, e, percent);
    await notifyWhenContextCrossesNewLevel($, percent);
    return next(e);
};

const launchSwapOnStopWithDebugLog: Hook<'classic.Stop'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'launchSwapOnStop','classic.Stop', e, next);
    const returned = await launchSwapOnStop($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

const blockUserPromptDuringSingleChatSwap: Hook<'prompt.submit'> = async ($, e, next) => {
    const isBlocked = await isSingleChatPromptBlocked($, e.text);
    if (!isBlocked)
        return writeStopHooksOffMarkerOnHandoffPrompt($, e, next);
    return { drop: String(await readValue($, getPluginName(), getSingleChatPromptDropReasonKey())) };
};

const logTurnOffStopHooksOnHandoffPrompt: Hook<'prompt.submit'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'blockUserPromptDuringSingleChatSwap', 'prompt.submit', e, next);
    const returned = await blockUserPromptDuringSingleChatSwap($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};


const reportContextUsageOnTurnCompleteWithDebugLog: Hook<'turn.complete'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'reportContextUsageOnTurnComplete', 'turn.complete', e, next);
    const returned = await reportContextUsageOnTurnComplete($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

export const register: Register = on => {
    on('prompt.submit', logTurnOffStopHooksOnHandoffPrompt).catch(logAndRethrowHookFailure);
    on('turn.complete', reportContextUsageOnTurnCompleteWithDebugLog).catch(logAndRethrowHookFailure);
    on('classic.Stop', launchSwapOnStopWithDebugLog).catch(logAndRethrowHookFailure);
    on('session.start', launchModSendOnSessionStart).catch(logAndRethrowHookFailure);
};
