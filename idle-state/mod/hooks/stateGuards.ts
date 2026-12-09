import type { Hook, EngineInterface } from 'claude-code';
import { getPluginName, getIdleStateFolderName, getIdleState, clearState, removeStopHooksOffMarker } from './idleStateShared';
import { isEventEnabled } from './dispatchSettings';

type SessionStartArguments = Parameters<Hook<'session.start'>>;
type SessionEndArguments = Parameters<Hook<'session.end'>>;
type PromptSubmitArguments = Parameters<Hook<'prompt.submit'>>;
type ToolCallArguments = Parameters<Hook<'tool.call'>>;

// Function declarations: the mod loader follows $ past an import only into one.
export async function clearStateOnSessionStart($: SessionStartArguments[0], e: SessionStartArguments[1], next: SessionStartArguments[2]) {
    const enabled = await isEventEnabled($, getPluginName(), 'session.start');
    if (!enabled)
        return next(e);
    const isWritingState = getIdleState().isWritingState;
    if (isWritingState)
        await removeStopHooksOffMarker($);
    return clearState($, e, next);
}

export async function clearStateOnSessionEnd($: SessionEndArguments[0], e: SessionEndArguments[1], next: SessionEndArguments[2]) {
    const enabled = await isEventEnabled($, getPluginName(), 'session.end');
    if (!enabled)
        return next(e);
    const isWritingState = getIdleState().isWritingState;
    if (isWritingState)
        await removeStopHooksOffMarker($);
    return clearState($, e, next);
}

function clearIdleTimerAndHandoffStateFilePath() {
    getIdleState().idleTimer?.cancel();
    getIdleState().handoffStateFilePath = undefined;
}

async function disableStateWritingIfUserPromptDuringStateWrite($: PromptSubmitArguments[0], promptText: string): Promise<void> {
    const isUserPromptDuringStateWrite = getIdleState().isWritingState && !promptText.includes(getIdleState().statePrompt);
    if (isUserPromptDuringStateWrite) {
        getIdleState().isWritingState = false;
        await removeStopHooksOffMarker($);
    }
}

export async function blockPromptAfterStateSaved($: PromptSubmitArguments[0], e: PromptSubmitArguments[1], next: PromptSubmitArguments[2]) {
    const enabled = await isEventEnabled($, getPluginName(), 'prompt.submit');
    if (!enabled)
        return next(e);
    clearIdleTimerAndHandoffStateFilePath();
    const stateFilePath = getIdleState().stateFilePath;
    if (stateFilePath === undefined) {
        await disableStateWritingIfUserPromptDuringStateWrite($, e.text);
        return next(e);
    }
    return { drop: `The chat cache has expired. You should exit this chat. Start a new chat and run /catch-up.` };
}

function saveHandoffStateFilePathOnWrite(e: Parameters<Hook<'tool.call'>>[1]) {
    if (e.tool === 'Write') {
        if (e.file_path === undefined)
            throw new Error('idle-state: Write call has no file_path');
        const isInIdleStateFolder = e.file_path.includes(`/${getIdleStateFolderName()}/`);
        if (isInIdleStateFolder) {
            const isJsonFile = e.file_path.endsWith('.json');
            if (isJsonFile)
                getIdleState().handoffStateFilePath = e.file_path;
        }
    }
}

function getIdleStateJsonWritePath(e: Parameters<Hook<'tool.call'>>[1]): string | undefined {
    if (e.tool !== 'Write')
        return undefined;
    if (e.file_path === undefined)
        return undefined;
    const isInIdleStateFolder = e.file_path.includes(`/${getIdleStateFolderName()}/`);
    if (!isInIdleStateFolder)
        return undefined;
    const isJsonFile = e.file_path.endsWith('.json');
    if (!isJsonFile)
        return undefined;
    return e.file_path;
}

async function denyHandoffWriteToWrongPath($: EngineInterface, e: Parameters<Hook<'tool.call'>>[1]): Promise<{ deny: string } | undefined> {
    const writtenHandoffPath = getIdleStateJsonWritePath(e);
    if (writtenHandoffPath === undefined)
        return undefined;
    const handoffPathMarkerPath = `${$.plugin.root}/../../dispatcher/handoff-path/${await $.session.id()}`;
    const hasHandoffPathMarker = await $.fs.exists(handoffPathMarkerPath);
    if (!hasHandoffPathMarker)
        return undefined;
    const requiredHandoffPath = (await $.fs.read(handoffPathMarkerPath)).trim();
    if (writtenHandoffPath === requiredHandoffPath)
        return undefined;
    return { deny: `Write the handoff file to exactly this path: ${requiredHandoffPath}` };
}

export async function denyToolsWhileStatePromptPending($: ToolCallArguments[0], e: ToolCallArguments[1], next: ToolCallArguments[2]) {
    const enabled = await isEventEnabled($, getPluginName(), 'tool.call');
    if (!enabled)
        return next(e);
    const handoffWriteDenial = await denyHandoffWriteToWrongPath($, e);
    if (handoffWriteDenial !== undefined)
        return handoffWriteDenial;
    saveHandoffStateFilePathOnWrite(e);
    const isWritingState = getIdleState().isWritingState;
    if (!isWritingState)
        return next(e);
    return { deny: 'The idle-state prompt is pending. Do not use any tools.' };
}
