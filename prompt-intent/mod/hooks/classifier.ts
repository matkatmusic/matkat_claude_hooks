import type { EngineInterface } from 'claude-code';
import { getModelReplyWithDebugLog } from './logHookFailure';

function getClassifierModel(): string {
    return 'claude-haiku-5-5';
}

function getClassifierTimeoutMs(): number {
    return 30 * 1000;
}

export function buildClassifierPrompt(question: string, promptText: string): string {
    return `${question}\n\nReply with only JSON. If yes, reply {"yes": [...]} with one string for each item you find, any number of items. Each string is the first 5 words of the line or sentence that holds that item. If no, reply {"no": []}.\n\nThe user's prompt:\n${promptText}`;
}

function parseYesItems(pluginName: string, replyText: string): string[] {
    const replyJson = replyText.slice(replyText.indexOf('{'), replyText.lastIndexOf('}') + 1);
    const parsed: { yes?: string[]; no?: string[] } = JSON.parse(replyJson);
    if (parsed.no !== undefined)
        return [];
    if (parsed.yes === undefined)
        throw new Error(`${pluginName}: the classifier reply has no "yes" or "no" key: ${replyText}`);
    return parsed.yes;
}

export async function fetchClassifierYesItems($: EngineInterface, pluginName: string, prompt: string): Promise<string[]> {
    const startedAt = await $.clock.now();
    const reply = await getModelReplyWithDebugLog($, { model: getClassifierModel(), prompt, timeoutMs: getClassifierTimeoutMs() });
    const elapsedMs = (await $.clock.now()) - startedAt;
    if (!reply.isAnswered) {
        const isAborted = reply.reason === 'aborted';
        if (isAborted)
            return [];
        throw new Error(`${pluginName}: the classifier gave no answer: ${reply.reason} after ${elapsedMs} ms`);
    }
    return parseYesItems(pluginName, reply.text);
}
