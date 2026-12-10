import type { EngineInterface } from 'claude-code';
import { loadOpenTasks, formatOpenTasks } from './taskList';
import type { FlaggedCheck } from './nudgeFile';
import { readEnabledQuestions, validateEnabledQuestions, type QuestionBody, type QuestionEntry, type EnabledQuestion } from './typesafeQuestionLoader';

function getTypesafeUrl(): string {
    return 'https://api.typesafe.ai/v1/systemone';
}

function getTypesafeModel(): string {
    return 'jev-latest';
}

interface TypesafeAnswer { type: string; noul?: number; probabilities?: Record<string, number> }

async function findLastUserPrompt($: EngineInterface): Promise<string> {
    const messages = await $.session.messages();
    for (let i = messages.length - 1; i >= 0; i--) {
        const message = messages[i]!;
        const hasToolResults = (message.toolResults ?? []).length > 0;
        const isUserText = message.role === 'user' && message.text !== '';
        const isRealPrompt = isUserText && !hasToolResults;
        if (isRealPrompt)
            return message.text;
    }
    throw new Error('ask-dont-dump: the session has no user prompt to send to TypeSafe');
}

function isAnswerFlagged(name: string, question: EnabledQuestion, answer: TypesafeAnswer): boolean {
    if (question.type === 'noul')
        return answer.noul! >= question.activationThreshold;
    let isFlagged = false;
    for (const choice of question.flagChoices) {
        const probability = answer.probabilities![choice];
        if (probability === undefined)
            throw new Error(`ask-dont-dump: TypeSafe answer for ${name} has no probability for ${choice}`);
        if (probability >= question.activationThreshold)
            isFlagged = true;
    }
    return isFlagged;
}

async function fetchTypesafeAnswers($: EngineInterface, reply: string, requestQuestions: Record<string, QuestionBody>): Promise<Record<string, TypesafeAnswer>> {
    const apiKey = await $.env.get('TYPESAFE_API_KEY');
    if (!apiKey)
        throw new Error('ask-dont-dump: TYPESAFE_API_KEY is not set');
    const state = { agentReply: reply, userPrompt: await findLastUserPrompt($), openTasks: formatOpenTasks(await loadOpenTasks($)) };
    const response = await $.http.fetch(getTypesafeUrl(), {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ state, questions: requestQuestions, model: getTypesafeModel() }),
    });
    if (!response.ok)
        throw new Error(`ask-dont-dump: TypeSafe answered ${response.status}: ${response.text}`);
    return JSON.parse(response.text).answers;
}

function buildRequestQuestions(enabledEntries: Record<string, QuestionEntry>): Record<string, QuestionBody> {
    const requestQuestions: Record<string, QuestionBody> = {};
    for (const [name, entry] of Object.entries(enabledEntries))
        requestQuestions[name] = entry.question;
    return requestQuestions;
}

function filterFlaggedChecks(checks: Record<string, EnabledQuestion>, answers: Record<string, TypesafeAnswer>): FlaggedCheck[] {
    const flagged: FlaggedCheck[] = [];
    for (const [name, check] of Object.entries(checks)) {
        const isFlagged = isAnswerFlagged(name, check, answers[name]!);
        if (isFlagged)
            flagged.push({ did: check.did, do: check.do, proof: '' });
    }
    return flagged;
}

export async function collectTypesafeFlaggedChecks($: EngineInterface, reply: string, questionsPath: string): Promise<FlaggedCheck[]> {
    const enabledEntries = await readEnabledQuestions($, questionsPath);
    const checks = validateEnabledQuestions(enabledEntries);
    const enabledCount = Object.keys(checks).length;
    if (enabledCount === 0)
        return [];
    const answers = await fetchTypesafeAnswers($, reply, buildRequestQuestions(enabledEntries));
    return filterFlaggedChecks(checks, answers);
}
