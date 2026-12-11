// test-helpers
import type { EngineInterface, ModelCompleteInput, ModelCompleteResult, On, PromptSubmitInput } from 'claude-code';

interface StubsSeen { context: readonly string[] | undefined; text: string | undefined; modelCalls: number }
type UnansweredReason = 'empty-reply' | 'aborted';

function getUsage() {
    return { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
}

export function getAllOnDispatchText() {
    return '{ "debugLoggingEnabled": false, "enablements": { "bug-report": { "prompt.submit": true }, "feature-request": { "prompt.submit": true }, "change-request": { "prompt.submit": true }, "ask-if-unclear": { "prompt.submit": true } } }';
}

export function getAllOffDispatchText() {
    return '{ "debugLoggingEnabled": false, "enablements": { "bug-report": { "prompt.submit": false }, "feature-request": { "prompt.submit": false }, "change-request": { "prompt.submit": false }, "ask-if-unclear": { "prompt.submit": false } } }';
}

export function getTypedPrompt() {
    return { text: 'the save button does nothing', wait: false, origin: { kind: 'composer' } } as const;
}

export function getPluginPrompt() {
    return { text: 'the save button does nothing', wait: false, origin: { kind: 'plugin', name: 'other-mod' } } as const;
}

export function getYesReply() {
    return '{"yes": ["the save button does"]}';
}

export function getNoReply() {
    return '{"no": []}';
}

function getKeywords() {
    return ['reporting a bug', 'feature request', 'functionality of the tool', 'asking for code'];
}

function findKeywordIndex(prompt: string): number {
    for (const [i, keyword] of getKeywords().entries()) {
        const hasKeyword = prompt.includes(keyword);
        if (hasKeyword)
            return i;
    }
    return -1;
}

function getNoUserFile() {
    return { value: false };
}

function getClockNow() {
    return { value: 0 };
}

function createDispatchTextReader(dispatchText: string) {
    function readDispatchText() {
        return { value: dispatchText };
    }
    return readDispatchText;
}

function createModelReplyGetter(seen: StubsSeen, answers: string[], isAnswered: boolean, unansweredReason: UnansweredReason) {
    function getModelReply(_$: EngineInterface, e: ModelCompleteInput): { value: ModelCompleteResult } {
        const index = findKeywordIndex(e.prompt);
        const text = answers[index] ?? getNoReply();
        seen.modelCalls++;
        if (!isAnswered)
            return { value: { isAnswered: false, reason: unansweredReason, usage: getUsage() } };
        return { value: { isAnswered: true, text, usage: getUsage() } };
    }
    return getModelReply;
}

function createPromptContextCollector(seen: StubsSeen) {
    function collectPromptContext(_$: EngineInterface, e: PromptSubmitInput) {
        seen.context = e.context;
        seen.text = e.text;
        return { text: e.text, context: e.context };
    }
    return collectPromptContext;
}

function createEnvironmentValueGetter(teamJob: string | undefined) {
    function getEnvironmentValue(_$: EngineInterface, e: { name: string }) {
        const values: Record<string, string | undefined> = { CLAUDE_TMUX_TEAM_JOB: teamJob };
        return { value: values[e.name] };
    }
    return getEnvironmentValue;
}

// answers are given in this order: bug-report, feature-request, change-request, ask-if-unclear
export function setUpStubs(on: On, answers: string[], dispatchText = getAllOnDispatchText(), isAnswered = true, unansweredReason: UnansweredReason = 'empty-reply', teamJob: string | undefined = undefined): StubsSeen {
    const seen: StubsSeen = { context: undefined, text: undefined, modelCalls: 0 };
    on('env.get', createEnvironmentValueGetter(teamJob));
    on('fs.exists', getNoUserFile);
    on('fs.read', createDispatchTextReader(dispatchText));
    on('clock.now', getClockNow);
    on('model.complete', createModelReplyGetter(seen, answers, isAnswered, unansweredReason));
    on('prompt.submit', createPromptContextCollector(seen));
    return seen;
}
