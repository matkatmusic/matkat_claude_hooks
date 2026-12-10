import type { Register, Hook, PromptSubmitInput, EngineInterface } from 'claude-code';
import { logAndRethrowHookFailure, wrapNextForDebugLog } from './logHookFailure';
import { getBugReportText, getFeatureRequestText, getChangeRequestText, getAskIfUnclearSentence, getDefinedTexts } from './intentTexts';
import { buildClassifierPrompt, fetchClassifierYesItems } from './classifier';

function getDispatcherDir(): string {
    return '../../dispatcher';
}

function getClaudeTmuxNoticePrefix(): string {
    return '[claude-tmux';
}

async function parseDefaultFile($: EngineInterface): Promise<{ enablements: Record<string, Record<string, boolean>>; values?: Record<string, Record<string, string | boolean>> }> {
    return JSON.parse(await $.fs.read(`${$.plugin.root}/${getDispatcherDir()}/dispatch.json`));
}

async function parseUserFile($: EngineInterface): Promise<{ enablements: Record<string, Record<string, boolean>>; values?: Record<string, Record<string, string | boolean>> } | undefined> {
    const userPath = `${$.plugin.root}/${getDispatcherDir()}/user-dispatch.json`;
    const hasUserFile = await $.fs.exists(userPath);
    if (!hasUserFile)
        return undefined;
    return JSON.parse(await $.fs.read(userPath));
}

function getEnablement(file: { enablements: Record<string, Record<string, boolean>> }, pluginName: string, event: string): boolean | undefined {
    return file.enablements[pluginName]?.[event];
}

async function readDefault($: EngineInterface, pluginName: string, event: string): Promise<boolean> {
    const defaults = await parseDefaultFile($);
    const defaultValue = getEnablement(defaults, pluginName, event);
    if (defaultValue === undefined)
        throw new Error(`dispatch.json has no enablement for ${pluginName} ${event}`);
    return defaultValue;
}

async function readUser($: EngineInterface, pluginName: string, event: string): Promise<boolean | undefined> {
    const user = await parseUserFile($);
    if (user === undefined)
        return undefined;
    return getEnablement(user, pluginName, event);
}

async function isEventEnabled($: EngineInterface, pluginName: string, event: string): Promise<boolean> {
    const userValue = await readUser($, pluginName, event);
    if (userValue !== undefined)
        return userValue;
    return await readDefault($, pluginName, event);
}


async function isPromptToClassify($: EngineInterface, e: PromptSubmitInput, pluginName: string): Promise<boolean> {
    const enabled = await isEventEnabled($, pluginName, 'prompt.submit');
    if (!enabled)
        return false;
    if (e.command !== undefined)
        return false;
    const startsWithClaudeTmuxNotice = e.text.startsWith(getClaudeTmuxNoticePrefix());
    if (startsWithClaudeTmuxNotice)
        return false;
    const isTypedByPerson = e.origin.kind === 'composer';
    return isTypedByPerson;
}

async function getFlaggedItems($: EngineInterface, e: PromptSubmitInput, pluginName: string, question: string): Promise<string[]> {
    const isClassified = await isPromptToClassify($, e, pluginName);
    if (!isClassified)
        return [];
    const prompt = buildClassifierPrompt(question, e.text);
    return await fetchClassifierYesItems($, pluginName, prompt);
}

async function getBugReportContext($: EngineInterface, e: PromptSubmitInput): Promise<string | undefined> {
    const items = await getFlaggedItems($, e, 'bug-report', 'Is the user reporting a bug?');
    if (items.length === 0)
        return undefined;
    return `${getBugReportText()} Flagged items (first 5 words): ${JSON.stringify(items)}. Create one task for each item.`;
}

async function getFeatureRequestContext($: EngineInterface, e: PromptSubmitInput): Promise<string | undefined> {
    const items = await getFlaggedItems($, e, 'feature-request', 'Is the user stating a feature request?');
    if (items.length === 0)
        return undefined;
    return `${getFeatureRequestText()} Flagged items (first 5 words): ${JSON.stringify(items)}. Create one task for each item.`;
}

async function getChangeRequestContext($: EngineInterface, e: PromptSubmitInput): Promise<string | undefined> {
    const items = await getFlaggedItems($, e, 'change-request', 'Is the user describing a change they want in the functionality of the tool?');
    if (items.length === 0)
        return undefined;
    return `${getChangeRequestText()} Flagged items (first 5 words): ${JSON.stringify(items)}. Create one task for each item.`;
}

async function isHelperChatOfTeam($: EngineInterface): Promise<boolean> {
    const teamJob = await $.env.get('CLAUDE_TMUX_TEAM_JOB');
    if (teamJob === undefined)
        return false;
    const defaults = await parseDefaultFile($);
    const directorJob = defaults.values?.['claude-tmux-team']?.['CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB'];
    return teamJob !== directorJob;
}

async function getAskIfUnclearItems($: EngineInterface, e: PromptSubmitInput): Promise<string[]> {
    const isHelperChat = await isHelperChatOfTeam($);
    if (isHelperChat)
        return [];
    return getFlaggedItems($, e, 'ask-if-unclear', 'Is the user asking for code, a file, or a setting to be built or changed?');
}

// The engine allows one unmatched prompt.submit hook per plugin, so this one runs all four checks.
const addIntentContext: Hook<'prompt.submit'> = async ($, e, next) => {
    const [bugText, featureText, changeText, askItems] = await Promise.all([getBugReportContext($, e), getFeatureRequestContext($, e), getChangeRequestContext($, e), getAskIfUnclearItems($, e)]);
    const added = getDefinedTexts([bugText, featureText, changeText]);
    const hasNoContext = added.length === 0;
    const hasNoAskItems = askItems.length === 0;
    const isUnchanged = hasNoContext && hasNoAskItems;
    if (isUnchanged)
        return next(e);
    const text = hasNoAskItems ? e.text : `${e.text} \n\n${getAskIfUnclearSentence()}`;
    if (hasNoContext)
        return next({ ...e, text });
    return next({ ...e, text, context: [...(e.context ?? []), ...added] });
};

const addIntentContextWithDebugLog: Hook<'prompt.submit'> = async ($, e, next) => {
    const debugLog = await wrapNextForDebugLog($, 'addIntentContext', 'prompt.submit', e, next);
    const returned = await addIntentContext($, e, debugLog.next);
    await debugLog.finish(returned);
    return returned;
};

export const register: Register = on => {
    on('prompt.submit', addIntentContextWithDebugLog).catch(logAndRethrowHookFailure);
};
