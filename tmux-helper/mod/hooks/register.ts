import type { Register, Hook, EngineInterface } from 'claude-code';
import { logAndRethrowHookFailure, logHookFailure } from './logHookFailure';
import { isEventEnabled, readValue } from './dispatchSettings';

// const PLUGIN_NAME = 'tmux-helper';
// const SKILL_NAME = 'matkat-hooks:tmux-new-helper';
// const DISPATCHER_DIR = '../../dispatcher';
// const OPEN_HELPER_CHATS_SCRIPT = '../../claude-tmux/individualSession/openHelperChats.ts';
// const NO_SESSION_TITLE = '';
// const OPEN_HELPER_CHATS_TIMEOUT_MS = 120 * 1000;
// const NOTICE_SECTION = 'claude-tmux';
// const NOTICE_KEY = 'CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE';
// const NOTICE_PLACEHOLDER = '{helperHandles}';
// const DROP_REASON = 'Opening the helper chats.';

function getPluginName(): string {
    return 'tmux-helper';
}

function getSkillName(): string {
    return 'matkat-hooks:tmux-new-helper';
}

function getOpenHelperChatsScript(): string {
    return '../../claude-tmux/individualSession/openHelperChats.ts';
}

function getNoSessionTitle(): string {
    return '';
}

function getOpenHelperChatsTimeoutMs(): number {
    return 120 * 1000;
}

function getNoticeSection(): string {
    return 'claude-tmux';
}

function getNoticeKey(): string {
    return 'CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE';
}

function getNoticePlaceholder(): string {
    return '{helperHandles}';
}

function getDropReason(): string {
    return 'Opening the helper chats.';
}

async function openHelperChats($: EngineInterface, argumentText: string): Promise<string[]> {
    const scriptPath = `${$.plugin.root}/${getOpenHelperChatsScript()}`;
    const result = await $.process.run(['bun', scriptPath, getNoSessionTitle(), argumentText], { timeoutMs: getOpenHelperChatsTimeoutMs() });
    if (result.exitCode !== 0)
        throw new Error(`openHelperChats.ts exited with code ${result.exitCode}: ${result.stderr}`);
    return JSON.parse(result.stdout);
}

function getHelperHandles(helperNames: string[]): string[] {
    const handles: string[] = [];
    for (const name of helperNames)
        handles.push(`@${name.split(' ').join('-')}`);
    return handles;
}

async function getHelpersCreatedNoticeText($: EngineInterface, helperNames: string[]): Promise<string> {
    const handles = getHelperHandles(helperNames);
    const noticeTemplate = String(await readValue($, getNoticeSection(), getNoticeKey()));
    return noticeTemplate.replace(getNoticePlaceholder(), handles.join(', '));
}

function scheduleHelpersCreatedNotice($: EngineInterface, text: string): void {
    async function logRejectedNotice(failure: unknown) {
        const message = failure instanceof Error ? failure.message : String(failure);
        await logHookFailure($, getPluginName(), 'prompt.submit', { kind: 'throw', message, budget: 0 });
    }
    function sendHelpersCreatedNotice() {
        void $.prompt.submit({ text }).catch(logRejectedNotice);
    }
    $.clock.after(0, sendHelpersCreatedNotice);
}

const openHelperChatsForSkill: Hook<'prompt.submit'> = async ($, e, next) => {
    const enabled = await isEventEnabled($, getPluginName(), 'prompt.submit');
    if (!enabled)
        return next(e);
    if (e.command === undefined)
        return next(e);
    const skillName = getSkillName();
    if (e.command.name !== skillName)
        return next(e);
    const helperNames = await openHelperChats($, e.command.args);
    const text = await getHelpersCreatedNoticeText($, helperNames);
    scheduleHelpersCreatedNotice($, text);
    return { drop: getDropReason() };
};

export const register: Register = on => {
    on('prompt.submit', openHelperChatsForSkill).catch(logAndRethrowHookFailure);
};
