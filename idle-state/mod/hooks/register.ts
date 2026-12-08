import type { Register, Hook, EngineInterface } from 'claude-code';
import { getPluginName, getIdleMinutesKey, getIdleState, writeStopHooksOffMarker } from './idleStateShared';
import { sendStatePrompt, scheduleStatePrompt } from './statePrompt';
import { writeStateFileAndExit } from './stateWriting';
import { logAndRethrowHookFailure, wrapNextForDebugLog } from './logHookFailure';
import { isEventEnabled, readValue } from './dispatchSettings';
import { clearStateOnSessionStart, clearStateOnSessionEnd, blockPromptAfterStateSaved, denyToolsWhileStatePromptPending } from './stateGuards';

const enableStateWriteOnStatePromptTurn: Hook<'turn.start'> = async ($, e, next) => {
    const enabled = await isEventEnabled($, getPluginName(), 'turn.start');
    if (!enabled)
        return next(e);
    if (e.agentId !== undefined)
        return next(e);
    if (getIdleState().statePrompt !== '') {
        const isStatePromptTurn = e.text.includes(getIdleState().statePrompt);
        if (isStatePromptTurn) {
            await writeStopHooksOffMarker($);
            getIdleState().isWritingState = true;
        }
    }
    return next(e);
};

const saveTranscriptPathOnStop: Hook<'classic.Stop'> = async (_$, e, next) => {
    getIdleState().transcriptPath = e.transcript_path;
    return next(e);
};



const updateIdleStateOnTurnComplete: Hook<'turn.complete'> = async ($, e, next) => {
    const enabled = await isEventEnabled($, getPluginName(), 'turn.complete');
    if (!enabled)
        return next(e);
    if (e.agentId !== undefined)
        return next(e);
    getIdleState().idleTimer?.cancel();
    if (getIdleState().isWritingState) {
        await writeStateFileAndExit($, e.isAborted);
        return next(e);
    }
    const idleMinutes = Number(await readValue($, getPluginName(), getIdleMinutesKey()));
    await scheduleStatePrompt($, idleMinutes);
    return next(e);
};


type ExitHookReturn = Awaited<ReturnType<Hook<'command.run'>>>;

async function writeIdleStateBeforeExit($: EngineInterface, e: Parameters<Hook<'command.run'>>[1], next: Parameters<Hook<'command.run'>>[2]): Promise<{ returned: ExitHookReturn; isStatePromptDue: boolean }> {
    const enabled = await isEventEnabled($, getPluginName(), 'command.run');
    if (!enabled)
        return { returned: await next(e), isStatePromptDue: false };
    if (getIdleState().stateFilePath !== undefined)
        return { returned: await next(e), isStatePromptDue: false };
    if (getIdleState().handoffStateFilePath !== undefined)
        return { returned: await next(e), isStatePromptDue: false };
    const handoffDoneMarkerPath = `${$.plugin.root}/../../dispatcher/handoff-done/${await $.session.id()}`;
    const isHandoffDone = await $.fs.exists(handoffDoneMarkerPath);
    if (isHandoffDone)
        return { returned: await next(e), isStatePromptDue: false };
    getIdleState().idleTimer?.cancel();
    return { returned: { text: 'Writing the idle-state file before exit.' }, isStatePromptDue: true };
}

const clearStateOnSessionStartWithDebugLog: Hook<'session.start'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'clearStateOnSessionStart', 'session.start', e, next);
    const returned = await clearStateOnSessionStart($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

const clearStateOnSessionEndWithDebugLog: Hook<'session.end'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'clearStateOnSessionEnd', 'session.end', e, next);
    const returned = await clearStateOnSessionEnd($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

const blockPromptAfterStateSavedWithDebugLog: Hook<'prompt.submit'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'blockPromptAfterStateSaved', 'prompt.submit', e, next);
    const returned = await blockPromptAfterStateSaved($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

const denyToolsWhileStatePromptPendingWithDebugLog: Hook<'tool.call'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'denyToolsWhileStatePromptPending', 'tool.call', e, next);
    const returned = await denyToolsWhileStatePromptPending($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

const updateIdleStateOnTurnCompleteWithDebugLog: Hook<'turn.complete'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'updateIdleStateOnTurnComplete', 'turn.complete', e, next);
    const returned = await updateIdleStateOnTurnComplete($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

const enableStateWriteOnStatePromptTurnWithDebugLog: Hook<'turn.start'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'enableStateWriteOnStatePromptTurn', 'turn.start', e, next);
    const returned = await enableStateWriteOnStatePromptTurn($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

const saveTranscriptPathOnStopWithDebugLog: Hook<'classic.Stop'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'saveTranscriptPathOnStop', 'classic.Stop', e, next);
    const returned = await saveTranscriptPathOnStop($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};


const writeIdleStateBeforeExitWithDebugLog: Hook<'command.run'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'writeIdleStateBeforeExit', 'command.run', e, next);
    const { returned, isStatePromptDue } = await writeIdleStateBeforeExit($, e, debugLog.next);
    await debugLog.finish(returned);
    function sendStatePromptNow() {
        return sendStatePrompt($);
    }
    if (isStatePromptDue)
        $.clock.after(0, sendStatePromptNow);
    return returned;
};

export const register: Register = on => {
    on('session.start', clearStateOnSessionStartWithDebugLog).catch(logAndRethrowHookFailure);
    on('session.end', clearStateOnSessionEndWithDebugLog).catch(logAndRethrowHookFailure);
    on('prompt.submit', blockPromptAfterStateSavedWithDebugLog).catch(logAndRethrowHookFailure);
    on('turn.complete', updateIdleStateOnTurnCompleteWithDebugLog).catch(logAndRethrowHookFailure);
    on('tool.call', denyToolsWhileStatePromptPendingWithDebugLog).catch(logAndRethrowHookFailure);
    on('turn.start', enableStateWriteOnStatePromptTurnWithDebugLog).catch(logAndRethrowHookFailure);
    on('classic.Stop', saveTranscriptPathOnStopWithDebugLog).catch(logAndRethrowHookFailure);
    on('command.run', { command: 'exit' }, writeIdleStateBeforeExitWithDebugLog).catch(logAndRethrowHookFailure);
};
