import type { Register, Hook, EngineInterface } from 'claude-code';
import { logAndRethrowHookFailure, wrapNextForDebugLog } from './logHookFailure';
import { collectTypesafeFlaggedChecks } from './typesafeChecks';
import { removeNudgeFile, writeNudgeFile, type FlaggedCheck } from './nudgeFile';
import { isEventEnabled, readValue } from './dispatchSettings';
import { collectFlaggedChecks } from './haikuChecker';
type TurnCompleteEvent = Parameters<Hook<'turn.complete'>>[1];

function getPluginName(): string {
    return 'ask-dont-dump';
}

class CheckerReasonState {
    private static readonly instance = new CheckerReasonState();
    public isAnsweringCheckerReason = false;
    private constructor() {}
    public static getInstance(): CheckerReasonState {
        return CheckerReasonState.instance;
    }
}

const setCheckerReasonFlagOnPrompt: Hook<'prompt.submit'> = async ($, e, next) => {
    const enabled = await isEventEnabled($, getPluginName(), 'prompt.submit');
    if (!enabled)
        return next(e);
    const isPluginOrigin = e.origin.kind === 'plugin';
    if (!isPluginOrigin) {
        CheckerReasonState.getInstance().isAnsweringCheckerReason = false;
        return next(e);
    }
    CheckerReasonState.getInstance().isAnsweringCheckerReason = e.origin.name === getPluginName();
    return next(e);
};

async function isReplyCheckable($: EngineInterface, e: TurnCompleteEvent): Promise<boolean> {
    const enabled = await isEventEnabled($, getPluginName(), 'turn.complete');
    if (!enabled)
        return false;
    if (e.agentId !== undefined)
        return false;
    if (e.reason !== 'answer')
        return false;
    const checkerReasonState = CheckerReasonState.getInstance();
    if (checkerReasonState.isAnsweringCheckerReason)
        return false;
    return true;
}

async function collectFlaggedChecksForReply($: EngineInterface, answer: string): Promise<FlaggedCheck[]> {
    const useTypesafe = await readValue($, getPluginName(), 'useTypesafe');
    const isTypesafeOn = useTypesafe === true;
    if (!isTypesafeOn)
        return collectFlaggedChecks($, answer);
    const typesafeQuestionsPath = await readValue($, getPluginName(), 'typesafeQuestions');
    if (typeof typesafeQuestionsPath !== 'string')
        throw new Error('ask-dont-dump: typesafeQuestions must be a path string');
    return collectTypesafeFlaggedChecks($, answer, typesafeQuestionsPath);
}

const validateReplyBeforeStop: Hook<'turn.complete'> = async ($, e, next) => {
    const isCheckable = await isReplyCheckable($, e);
    if (!isCheckable)
        return next(e);
    const flagged = await collectFlaggedChecksForReply($, e.answer);
    const isAnyFlagged = flagged.length > 0;
    if (!isAnyFlagged)
        return next(e);
    const nudgePath = await writeNudgeFile($, flagged);
    // void $.prompt.submit({ text: `ask-dont-dump flagged your last reply. Read ${nudgePath} and do each item in its "do" list.` });
    void $.prompt.submit({ text: `ask-dont-dump flagged your last reply. Read ${nudgePath} and do each item's "do" field.` });
    return next(e);
};

const removeNudgeFileOnSessionEnd: Hook<'session.end'> = async ($, e, next) => {
    const enabled = await isEventEnabled($, getPluginName(), 'session.end');
    if (!enabled)
        return next(e);
    await removeNudgeFile($, e.sessionId);
    return next(e);
};

const setCheckerReasonFlagOnPromptWithDebugLog: Hook<'prompt.submit'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'setCheckerReasonFlagOnPrompt', 'prompt.submit', e, next);
    const returned = await setCheckerReasonFlagOnPrompt($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

const validateReplyBeforeStopWithDebugLog: Hook<'turn.complete'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'validateReplyBeforeStop', 'turn.complete', e, next);
    const returned = await validateReplyBeforeStop($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

const removeNudgeFileOnSessionEndWithDebugLog: Hook<'session.end'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'removeNudgeFileOnSessionEnd', 'session.end', e, next);
    const returned = await removeNudgeFileOnSessionEnd($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

export const register: Register = on => {
    on('prompt.submit', setCheckerReasonFlagOnPromptWithDebugLog).catch(logAndRethrowHookFailure);
    on('turn.complete', validateReplyBeforeStopWithDebugLog).catch(logAndRethrowHookFailure);
    on('session.end', removeNudgeFileOnSessionEndWithDebugLog).catch(logAndRethrowHookFailure);
};
