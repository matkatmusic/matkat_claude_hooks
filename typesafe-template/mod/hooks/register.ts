import type { EngineInterface, Hook, HttpResponse, Register } from 'claude-code';
import { listQuestionsErrors, listStateErrors, listUndefinedReferences } from '../typesafe-checks/typesafeChecks';
import { fillStateTemplate } from './fillState';
import { getShouldLogResponse, loadLoggingSetting } from './loggingSetting';
import { writeResponseToLogFile, type TypesafeAnswer, type TypesafeAnswers } from './responseLog';

// const TYPESAFE_URL = 'https://api.typesafe.ai/v1/systemone';
// const TYPESAFE_MODEL = 'jev-latest';

function getTypesafeUrl(): string {
    return 'https://api.typesafe.ai/v1/systemone';
}

function getTypesafeModel(): string {
    return 'jev-latest';
}

// Add other data here. state.json reads each key as {{other.<key>}}.
async function readOtherData($: EngineInterface): Promise<Record<string, unknown>> {
    return { projectFolder: await $.session.root() };
}

async function readJsonFile($: EngineInterface, fileName: string): Promise<unknown> {
    return JSON.parse(await $.fs.read(`${$.plugin.root}/hooks/${fileName}`));
}

function validateTypesafeRequest(state: unknown, questions: unknown): void {
    const shapeErrors = [...listStateErrors(state), ...listQuestionsErrors(questions)];
    if (shapeErrors.length > 0)
        throw new Error(`typesafe-template: ${shapeErrors.join('; ')}`);
    const referenceErrors = listUndefinedReferences(state, questions as Record<string, unknown>);
    if (referenceErrors.length > 0)
        throw new Error(`typesafe-template: ${referenceErrors.join('; ')}`);
}

async function logResponseWhenEnabled($: EngineInterface, response: HttpResponse, questions: unknown): Promise<void> {
    const shouldLogResponse = getShouldLogResponse();
    if (shouldLogResponse === true)
        await writeResponseToLogFile($, response, questions, await $.clock.now());
}

async function fetchTypesafeAnswers($: EngineInterface, state: unknown, questions: unknown): Promise<TypesafeAnswers> {
    const apiKey = await $.env.get('TYPESAFE_API_KEY');
    if (!apiKey)
        throw new Error('typesafe-template: TYPESAFE_API_KEY is not set');
    const response = await $.http.fetch(getTypesafeUrl(), {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ state, questions, model: getTypesafeModel() }),
    });
    if (!response.ok)
        throw new Error(`typesafe-template: TypeSafe answered ${response.status}: ${response.text}`);
    await logResponseWhenEnabled($, response, questions);
    return JSON.parse(response.text).answers;
}

function formatAnswerAsText(questionName: string, answer: TypesafeAnswer): string {
    if (answer.type === 'noul')
        return `${questionName}: yes chance ${answer.noul}`;
    if (answer.type === 'choice')
        return `${questionName}: ${answer.choice} (chance ${answer.probabilities[answer.choice]})`;
    if (answer.type === 'score')
        return `${questionName}: score ${answer.score}`;
    throw new Error(`typesafe-template: question ${questionName} has an unknown answer type`);
}

// Change this to use the answers. hookInput is the hook input. answers has one entry per question in questions.json.
function reportAnswers($: EngineInterface, hookInput: unknown, answers: TypesafeAnswers): void {
    const answerLines: string[] = [];
    for (const [questionName, answer] of Object.entries(answers))
        answerLines.push(formatAnswerAsText(questionName, answer));
    $.ui.toast(answerLines.join('\n'));
}

// To use another event, change the event name here and in register.
const sendHookInputToTypesafe: Hook<'turn.complete'> = async ($, e, next) => {
    await loadLoggingSetting($);
    const questions = await readJsonFile($, 'questions.json');
    const stateTemplate = await readJsonFile($, 'state.json');
    const sources = { hook: e, other: await readOtherData($) };
    const state = fillStateTemplate(stateTemplate, sources);
    validateTypesafeRequest(state, questions);
    const answers = await fetchTypesafeAnswers($, state, questions);
    reportAnswers($, e, answers);
    return next(e);
};

export const register: Register = (on) => {
    on('turn.complete', sendHookInputToTypesafe);
};
