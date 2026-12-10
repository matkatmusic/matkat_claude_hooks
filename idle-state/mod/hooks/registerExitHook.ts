import type { Hook, EngineInterface } from 'claude-code';
import { getPluginName, getIdleState } from './idleStateShared';
import { sendStatePrompt } from './statePrompt';
import { wrapNextForDebugLog } from './logHookFailure';
import { isEventEnabled } from './dispatchSettings';

type ExitHookReturn = Awaited<ReturnType<Hook<'command.run'>>>;

export async function isHandoffDoneMarkerPresent($: EngineInterface): Promise<boolean> {
    const handoffDoneMarkerPath = `${$.plugin.root}/../../dispatcher/handoff-done/${await $.session.id()}`;
    return $.fs.exists(handoffDoneMarkerPath);
}

async function writeIdleStateBeforeExit($: EngineInterface, e: Parameters<Hook<'command.run'>>[1], next: Parameters<Hook<'command.run'>>[2]): Promise<{ returned: ExitHookReturn; isStatePromptDue: boolean }> {
    const enabled = await isEventEnabled($, getPluginName(), 'command.run');
    if (!enabled)
        return { returned: await next(e), isStatePromptDue: false };
    const idleState = getIdleState();
    if (idleState.stateFilePath !== undefined)
        return { returned: await next(e), isStatePromptDue: false };
    if (idleState.handoffStateFilePath !== undefined)
        return { returned: await next(e), isStatePromptDue: false };
    const isHandoffDone = await isHandoffDoneMarkerPresent($);
    if (isHandoffDone)
        return { returned: await next(e), isStatePromptDue: false };
    getIdleState().idleTimer?.cancel();
    return { returned: { text: 'Writing the idle-state file before exit.' }, isStatePromptDue: true };
}

export async function writeIdleStateBeforeExitWithDebugLog($: EngineInterface, e: Parameters<Hook<'command.run'>>[1], next: Parameters<Hook<'command.run'>>[2]): Promise<ExitHookReturn> {
    const debugLog = await wrapNextForDebugLog($, 'writeIdleStateBeforeExit', 'command.run', e, next);
    const { returned, isStatePromptDue } = await writeIdleStateBeforeExit($, e, debugLog.next);
    await debugLog.finish(returned);
    function sendStatePromptNow() {
        return sendStatePrompt($);
    }
    if (isStatePromptDue)
        $.clock.after(0, sendStatePromptNow);
    return returned;
}
