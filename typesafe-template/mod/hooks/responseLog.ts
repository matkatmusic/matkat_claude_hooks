import type { EngineInterface, HttpResponse } from 'claude-code';

// const TIME_SEPARATOR_PATTERN = /[:.]/g;

export type TypesafeAnswer =
  | { type: 'noul'; noul: number }
  | { type: 'choice'; choice: string; confidence: number; probabilities: Record<string, number> }
  | { type: 'score'; score: number; probabilities: Record<string, number> };
export type TypesafeAnswers = Record<string, TypesafeAnswer>;
type LoggedCriteria = Record<string, unknown> | null | undefined;
interface LoggedQuestion { instructions?: unknown; criteria?: LoggedCriteria }

function formatCriteriaText(criteriaValue: unknown): string {
    if (typeof criteriaValue === 'string')
        return criteriaValue;
    return JSON.stringify(criteriaValue);
}

function formatAskedText(instructions: unknown): string {
    if (typeof instructions === 'string')
        return instructions;
    if (typeof instructions === 'object') {
        if (instructions !== null) {
            const question = (instructions as { question?: unknown }).question;
            if (typeof question === 'string')
                return question;
        }
    }
    return JSON.stringify(instructions);
}

function formatNoulAnswerForLog(noul: number, criteria: LoggedCriteria): string {
    const isYes = noul >= 0.5;
    const yesOrNo = isYes ? 'Yes' : 'No';
    if (criteria === undefined)
        return yesOrNo;
    if (criteria === null)
        return yesOrNo;
    const criteriaKey = isYes ? 'true' : 'false';
    const criteriaValue = criteria[criteriaKey];
    if (criteriaValue === undefined)
        return `${yesOrNo}, <no defined value in 'criteria'>`;
    return `${yesOrNo}, ${formatCriteriaText(criteriaValue)}`;
}

function findMostLikelyScoreLevel(probabilities: Record<string, number>): number {
    let mostLikelyLevel = '';
    let highestProbability = -1;
    for (const [level, probability] of Object.entries(probabilities)) {
        if (probability > highestProbability) {
            mostLikelyLevel = level;
            highestProbability = probability;
        }
    }
    return Number(mostLikelyLevel);
}

function formatAnswerForLog(questionName: string, answer: TypesafeAnswer, criteria: LoggedCriteria): string {
    if (answer.type === 'noul')
        return formatNoulAnswerForLog(answer.noul, criteria);
    if (answer.type === 'choice')
        return formatCriteriaText(criteria![answer.choice]);
    if (answer.type === 'score')
        return formatCriteriaText(criteria![findMostLikelyScoreLevel(answer.probabilities)]);
    throw new Error(`typesafe-template: question ${questionName} has an unknown answer type`);
}

export async function writeResponseToLogFile($: EngineInterface, response: HttpResponse, questions: unknown, now: number): Promise<void> {
    const answers: TypesafeAnswers = JSON.parse(response.text).answers;
    const questionsByName = questions as Record<string, LoggedQuestion>;
    const log: Record<string, { asked: string; answer: string }> = {};
    for (const [questionName, answer] of Object.entries(answers)) {
        const question = questionsByName[questionName]!;
        log[questionName] = { asked: formatAskedText(question.instructions), answer: formatAnswerForLog(questionName, answer, question.criteria) };
    }
    const timeSeparatorPattern = /[:.]/g;
    const fileName = `${new Date(now).toISOString().replace(timeSeparatorPattern, '-')}.json`;
    await $.fs.write(`${$.plugin.root}/hooks/results/${fileName}`, JSON.stringify(log, null, 4));
}
