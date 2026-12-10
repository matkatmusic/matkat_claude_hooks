import type { EngineInterface } from 'claude-code';
import { getPluginName, getToastMilliseconds, getDispatcherDir, readValue } from './dispatchSettings';

function getSingleChatSwapToastKey(): string {
    return 'CLAUDE_HOOKS_CONTEXT_EXIT_SINGLE_CHAT_SWAP_TOAST';
}

export function wrapShellWord(text: string): string {
    return "'" + text.replaceAll("'", "'\\''") + "'";
}

function wrapRequiredEnvironmentValue(environmentName: string, environmentValue: string | undefined): string {
    if (environmentValue === undefined)
        throw new Error(`the claude-tmux chat has no ${environmentName} value`);
    return wrapShellWord(environmentValue);
}

async function listSingleChatSwapArguments($: EngineInterface, sessionId: string): Promise<string> {
    // $.env.get needs literal names, so the loop over SINGLE_CHAT_ENVIRONMENT_NAMES is spelled out
    const swapArgumentWords: string[] = [];
    swapArgumentWords.push(wrapRequiredEnvironmentValue('CLAUDE_TMUX_NAME', await $.env.get('CLAUDE_TMUX_NAME')));
    swapArgumentWords.push(wrapRequiredEnvironmentValue('CLAUDE_TMUX_CHAT_NUMBER', await $.env.get('CLAUDE_TMUX_CHAT_NUMBER')));
    swapArgumentWords.push(wrapRequiredEnvironmentValue('CLAUDE_TMUX_MODEL', await $.env.get('CLAUDE_TMUX_MODEL')));
    swapArgumentWords.push(wrapRequiredEnvironmentValue('CLAUDE_TMUX_WORK_DIRECTORY', await $.env.get('CLAUDE_TMUX_WORK_DIRECTORY')));
    swapArgumentWords.push(wrapRequiredEnvironmentValue('TMUX_PANE', await $.env.get('TMUX_PANE')));
    swapArgumentWords.push(wrapShellWord(sessionId));
    const swapPercentArgument = await $.env.get('CLAUDE_TMUX_SWAP_PERCENT');
    swapArgumentWords.push(wrapShellWord(swapPercentArgument ?? ''));
    return swapArgumentWords.join(' ');
}

export async function launchSingleChatSwap($: EngineInterface, sessionId: string): Promise<void> {
    const swapArguments = await listSingleChatSwapArguments($, sessionId);
    const scriptFolder = `${$.plugin.root}/../../claude-tmux/individualSession`;
    const logPath = `${$.plugin.root}/${getDispatcherDir()}/claude-tmux-swap.log`;
    const swapCommand = `bun ${scriptFolder}/swapSingleChat.ts ${swapArguments} >> ${logPath} 2>&1`;
    const failedCommand = `bun ${scriptFolder}/swapSingleChatFailed.ts ${swapArguments} >> ${logPath} 2>&1`;
    const result = await $.process.run(['tmux', 'run-shell', '-b', `${swapCommand} || ${failedCommand}`]);
    if (result.exitCode !== 0)
        throw new Error(`tmux run-shell failed: ${result.stderr}`);
    const isSwapStartedRef = { plugin: 'context-exit', key: 'isSwapStarted' } as const;
    await $.state.set(isSwapStartedRef, true);
    const toastText = String(await readValue($, getPluginName(), getSingleChatSwapToastKey()));
    $.ui.toast(toastText, { timeoutMs: getToastMilliseconds() });
    $.ui.status(toastText);
}

export async function isSingleChatPromptBlocked($: EngineInterface, text: string): Promise<boolean> {
    const singleChatName = await $.env.get('CLAUDE_TMUX_NAME');
    if (singleChatName === undefined)
        return false;
    const isSwapStartedRef = { plugin: 'context-exit', key: 'isSwapStarted' } as const;
    const { value: isSwapStarted = false } = await $.state.get(isSwapStartedRef);
    if (!isSwapStarted)
        return false;
    const isSlashCommand = text.startsWith('/');
    if (isSlashCommand)
        return false;
    const swapFailedMarkerPath = `${$.plugin.root}/${getDispatcherDir()}/swap-failed/${await $.session.id()}`;
    const isSwapFailed = await $.fs.exists(swapFailedMarkerPath);
    return !isSwapFailed;
}
