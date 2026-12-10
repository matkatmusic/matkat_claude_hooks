import type { Register, Hook, EngineInterface } from 'claude-code';
import { getPluginName, getIdleMinutesKey, getIdleState, writeStopHooksOffMarker } from './idleStateShared';
import { scheduleStatePrompt } from './statePrompt';
import { writeIdleStateBeforeExitWithDebugLog } from './registerExitHook';
import { writeStateFileAndExit } from './stateWriting';
import { logAndRethrowHookFailure, wrapNextForDebugLog } from './logHookFailure';
import { isEventEnabled, readValue } from './dispatchSettings';
import { clearStateOnSessionStart, clearStateOnSessionEnd, blockPromptAfterStateSaved, denyToolsWhileStatePromptPending } from './stateGuards';

async function enableStateWritingIfStatePromptTurn($: EngineInterface, turnText: string): Promise<void> {
    const idleState = getIdleState();
    if (idleState.statePrompt !== '') {
        const isStatePromptTurn = turnText.includes(idleState.statePrompt);
        if (isStatePromptTurn) {
            await writeStopHooksOffMarker($);
            idleState.isWritingState = true;
        }
    }
}

const enableStateWriteOnStatePromptTurn: Hook<'turn.start'> = async ($, e, next) => {
    const enabled = await isEventEnabled($, getPluginName(), 'turn.start');
    if (!enabled)
        return next(e);
    if (e.agentId !== undefined)
        return next(e);
    await enableStateWritingIfStatePromptTurn($, e.text);
    return next(e);
};

const saveTranscriptPathOnStop: Hook<'classic.Stop'> = async (_$, e, next) => {
    getIdleState().transcriptPath = e.transcript_path;
    return next(e);
};



async function scheduleStatePromptAfterConfiguredIdleMinutes($: EngineInterface): Promise<void> {
    const idleMinutes = Number(await readValue($, getPluginName(), getIdleMinutesKey()));
    await scheduleStatePrompt($, idleMinutes);
}

const updateIdleStateOnTurnComplete: Hook<'turn.complete'> = async ($, e, next) => {
    const enabled = await isEventEnabled($, getPluginName(), 'turn.complete');
    if (!enabled)
        return next(e);
    if (e.agentId !== undefined)
        return next(e);
    getIdleState().idleTimer?.cancel();
    const isWritingState = getIdleState().isWritingState;
    if (isWritingState) {
        await writeStateFileAndExit($, e.isAborted);
        return next(e);
    }
    await scheduleStatePromptAfterConfiguredIdleMinutes($);
    return next(e);
};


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
