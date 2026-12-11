// test-helpers
import { getDispatchText, setUpCheckerStubs, type TypesafeStubs } from './checkerTestHelpers';

function getUseTypesafeText() {
    return '{ "enablements": {}, "values": { "ask-dont-dump": { "useTypesafe": true } } }';
}
export function getLastRealPrompt() {
    return 'fix the crash';
}
function getDefaultMessages() {
    return [
        { role: 'user', text: 'an older prompt', toolUses: [] },
        { role: 'assistant', text: 'older reply', toolUses: [] },
        { role: 'user', text: getLastRealPrompt(), toolUses: [] },
        { role: 'assistant', text: '', toolUses: [{ tool: 'Read' }] },
        { role: 'user', text: 'tool output text', toolUses: [], toolResults: [{ tool_use_id: 'x', text: 'tool output text', isError: false }] },
    ];
}
export function getDefaultInputs() {
    return [{ name: 'agentReply', used: true }, { name: 'openTasks', used: true }, { name: 'userPrompt', used: false }];
}
export function getDefaultQuestion() {
    return {
        type: 'noul',
        instructions: { background: '`agentReply` is a reply. `openTasks` lists tasks.', question: 'Is it so?' },
        criteria: { true: 'the `agentReply` says it', false: 'the `agentReply` does not say it' },
    };
}

export function buildQuestionsText(questions: Record<string, unknown>): string {
    return JSON.stringify(questions);
}

export function buildNoulEntry(name: string, configOverrides: Record<string, unknown> = {}, questionOverrides: Record<string, unknown> = {}) {
    const config = { enabled: true, activationThreshold: 0.7, did: `did ${name}`, do: `do ${name}`, expectedInputs: getDefaultInputs(), ...configOverrides };
    return { config, question: { ...getDefaultQuestion(), ...questionOverrides } };
}

export function buildChoiceEntry(name: string, activationThreshold: number, flagChoices: string[]) {
    const config = { enabled: true, activationThreshold, flagChoices, did: `did ${name}`, do: `do ${name}`, expectedInputs: getDefaultInputs() };
    return { config, question: { ...getDefaultQuestion(), type: 'choice' } };
}

export function buildAnswersText(answers: Record<string, unknown>): string {
    return JSON.stringify({ model: 'jev-latest', answers, usage: {} });
}

export function buildQuietAnswersText(): string {
    return buildAnswersText({ alpha: { type: 'noul', noul: 0.1 } });
}

function getFixedClockNow() {
    return { value: Date.UTC(2026, 0, 2, 3, 4, 5) };
}

export function setUpTypesafeStubs(on: Parameters<typeof setUpCheckerStubs>[0], typesafe: TypesafeStubs, messages: unknown[] = getDefaultMessages()) {
    const stubs = setUpCheckerStubs(on, ['yes', 'yes', 'yes'], getDispatchText(), getUseTypesafeText(), true, undefined, [], messages, typesafe);
    on('clock.now', getFixedClockNow);
    return stubs;
}

export function readFailureLog(fileWrites: { path: string; text: string }[]): string {
    for (const write of fileWrites) {
        const isFailureLog = write.path.endsWith('/ask-dont-dump.log');
        if (isFailureLog)
            return write.text;
    }
    throw new Error('no failure log was written');
}

export function containsFailureLog(fileWrites: { path: string; text: string }[]): boolean {
    for (const write of fileWrites) {
        const isFailureLog = write.path.endsWith('/ask-dont-dump.log');
        if (isFailureLog)
            return true;
    }
    return false;
}
