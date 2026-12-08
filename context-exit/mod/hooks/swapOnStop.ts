import type { Hook } from 'claude-code';
import { getPluginName, getToastMilliseconds, getDispatcherDir, isEventEnabled, readValue } from './dispatchSettings';
import { launchSingleChatSwap, wrapShellWord } from './singleChatSwap';
import { getSwapMode, getSwapPercent, isSwapDue } from './swapRules';

type StopHookArguments = Parameters<Hook<'classic.Stop'>>;
type SwapInput = Parameters<typeof isSwapDue>[0];

function getSwapPercentKey(): string {
    return 'CLAUDE_HOOKS_CONTEXT_EXIT_SWAP_PERCENT';
}

function getSingleChatSwapBlockedNoticeKey(): string {
    return 'CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_SWAP_BLOCKED_NOTICE';
}

async function getSwapModeFromEnvironment($: StopHookArguments[0]) {
    const teamName = await $.env.get('CLAUDE_TMUX_TEAM_NAME');
    const singleChatName = await $.env.get('CLAUDE_TMUX_NAME');
    return getSwapMode(teamName, singleChatName);
}

async function readIsSwapStartedAfterClearingFailedMarker($: StopHookArguments[0], sessionId: string): Promise<boolean> {
    const isSwapStartedRef = { plugin: 'context-exit', key: 'isSwapStarted' } as const;
    const { value: isSwapStarted = false } = await $.state.get(isSwapStartedRef);
    if (!isSwapStarted)
        return false;
    const swapFailedMarkerPath = `${$.plugin.root}/${getDispatcherDir()}/swap-failed/${sessionId}`;
    const isSwapFailed = await $.fs.exists(swapFailedMarkerPath);
    if (!isSwapFailed)
        return true;
    await $.process.run(['rm', swapFailedMarkerPath]);
    await $.state.set(isSwapStartedRef, false);
    return false;
}

async function buildSwapInput($: StopHookArguments[0], e: StopHookArguments[1], swapMode: SwapInput['swapMode'], sessionId: string): Promise<SwapInput> {
    const usage = await $.session.usage();
    const dispatchSwapPercent = Number(await readValue($, getPluginName(), getSwapPercentKey()));
    const environmentSwapPercent = await $.env.get('CLAUDE_TMUX_SWAP_PERCENT');
    const swapPercent = getSwapPercent(swapMode, environmentSwapPercent, dispatchSwapPercent);
    const backgroundTaskCount = (e.background_tasks ?? []).length;
    const isSwapStarted = await readIsSwapStartedAfterClearingFailedMarker($, sessionId);
    return { swapMode, percent: usage.context.percent, swapPercent, backgroundTaskCount, isSwapStarted };
}

async function showBlockedSwapNotice($: StopHookArguments[0], e: StopHookArguments[1], swapInput: SwapInput) {
    const isBlockedByBackgroundTasks = isSwapDue({ ...swapInput, backgroundTaskCount: 0 });
    if (!isBlockedByBackgroundTasks)
        return;
    const taskDescriptions: string[] = [];
    for (const backgroundTask of e.background_tasks ?? [])
        taskDescriptions.push(backgroundTask.description);
    const noticeTemplate = String(await readValue($, getPluginName(), getSingleChatSwapBlockedNoticeKey()));
    const noticeText = noticeTemplate.replace('{count}', String(swapInput.backgroundTaskCount)).replace('{tasks}', taskDescriptions.join('; '));
    $.ui.toast(noticeText, { timeoutMs: getToastMilliseconds() });
    $.ui.status(noticeText);
}

async function launchTeamSwap($: StopHookArguments[0], sessionId: string) {
    const teamName = await $.env.get('CLAUDE_TMUX_TEAM_NAME');
    const job = await $.env.get('CLAUDE_TMUX_TEAM_JOB');
    const chatName = await $.env.get('CLAUDE_TMUX_TEAM_CHAT_NAME');
    const isSwapStartedRef = { plugin: 'context-exit', key: 'isSwapStarted' } as const;
    await $.state.set(isSwapStartedRef, true);
    const scriptFolder = `${$.plugin.root}/../../claude-tmux/teamSession`;
    const logPath = `${$.plugin.root}/${getDispatcherDir()}/claude-tmux-team-swap.log`;
    const swapArguments = `${wrapShellWord(teamName!)} ${wrapShellWord(job!)} ${wrapShellWord(chatName!)}`;
    const swapCommand = `bun ${scriptFolder}/swapChat.ts ${swapArguments} ${wrapShellWord(sessionId)} >> ${logPath} 2>&1`;
    const failedCommand = `bun ${scriptFolder}/swapFailed.ts ${swapArguments} ${wrapShellWord(sessionId)} >> ${logPath} 2>&1`;
    const result = await $.process.run(['tmux', 'run-shell', '-b', `${swapCommand} || ${failedCommand}`]);
    if (result.exitCode !== 0)
        throw new Error(`tmux run-shell failed: ${result.stderr}`);
}

async function launchSwap($: StopHookArguments[0], swapMode: SwapInput['swapMode'], sessionId: string) {
    if (swapMode === 'single')
        return launchSingleChatSwap($, sessionId);
    return launchTeamSwap($, sessionId);
}

// A function declaration: the mod loader follows $ past an import only into one.
export async function startSwapOnStop($: StopHookArguments[0], e: StopHookArguments[1], next: StopHookArguments[2]) {
    const enabled = await isEventEnabled($, getPluginName(), 'classic.Stop');
    if (!enabled)
        return next(e);
    const swapMode = await getSwapModeFromEnvironment($);
    const sessionId = await $.session.id();
    const swapInput = await buildSwapInput($, e, swapMode, sessionId);
    const isDue = isSwapDue(swapInput);
    if (!isDue) {
        await showBlockedSwapNotice($, e, swapInput);
        return next(e);
    }
    await launchSwap($, swapMode, sessionId);
    return next(e);
}
