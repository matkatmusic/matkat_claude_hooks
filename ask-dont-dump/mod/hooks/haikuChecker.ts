import type { EngineInterface } from 'claude-code';
import { loadOpenTasks, isEveryTaskNumberOpen, formatOpenTasks, type OpenTask } from './taskList';
import { loadEarlierAnswers, formatEarlierAnswers, type EarlierAnswer } from './earlierAnswers';
import { getModelReplyWithDebugLog } from './logHookFailure';
import { parseYesPhrase, type FlaggedCheck } from './nudgeFile';
import { getReplyChecks, type ReplyCheck } from './replyChecks';

function getAnswerFormatLine(): string {
    return 'Answer no, or answer yes followed by the exact sentence from the message that made you say yes.';
}

function getCheckerModel(): string {
    return 'claude-haiku-5-5';
}

function getCheckerTimeoutMs(): number {
    return 30 * 1000;
}

function buildQuestionLinePreamble(check: ReplyCheck): string {
    const hasName = check.name !== undefined;
    if (hasName)
        return `You are checking for ${check.name}.  `;

    return '';
}

function buildQuestionLine(check: ReplyCheck): string {
    let questionLine = buildQuestionLinePreamble(check);
    // questionLine += `Is ${check.question} `;
    questionLine += `Is ${check.question}`;

    if (check.skipsListedTasks)
        questionLine += ' that is not on this task list';

    questionLine += ' written in this message?';

    if (check.footnote)
        questionLine += ` ${check.footnote}`;

    return questionLine;
}

export function buildPrompt(check: ReplyCheck, answer: string, openTasks: OpenTask[], earlierAnswers: EarlierAnswer[]): string {
    const questionLine = buildQuestionLine(check);
    let prompt = `${questionLine}\n\n${getAnswerFormatLine()}\n\n`;

    if (check.skipsListedTasks)
    // prompt += `\n\nThe task list:\n${formatOpenTasks(openTasks)}\n\n`;
        prompt += `The task list:\n${formatOpenTasks(openTasks)}\n\n`;

    const hasEarlierAnswers = earlierAnswers.length > 0;
    if (hasEarlierAnswers)
        prompt += `The user already answered these questions in this chat. Do not flag an item that one of these answers already settled:\n${formatEarlierAnswers(earlierAnswers)}\n\n`;

    prompt += `The message:\n${answer}`;
    return prompt;
}

async function getReplyPhrase($: EngineInterface, answer: string, check: ReplyCheck, openTasks: OpenTask[], earlierAnswers: EarlierAnswer[]): Promise<string> {
    const prompt = buildPrompt(check, answer, openTasks, earlierAnswers);
    const reply = await getModelReplyWithDebugLog($, { model: getCheckerModel(), prompt, timeoutMs: getCheckerTimeoutMs() });
    if (!reply.isAnswered)
        throw new Error(`ask-dont-dump: the checker gave no answer: ${reply.reason}`);

    return parseYesPhrase(reply.text, answer);
}

function listAskedChecks(answer: string, openTasks: OpenTask[]): ReplyCheck[] {
    const isTaskMentioned = isEveryTaskNumberOpen(answer, openTasks);
    const askedChecks: ReplyCheck[] = [];
    for (const check of getReplyChecks()) {
        const isSkipped = check.skipsListedTasks === true && isTaskMentioned;
        if (isSkipped)
            continue;
        askedChecks.push(check);
    }
    return askedChecks;
}

function listFlaggedChecks(askedChecks: ReplyCheck[], phrases: string[]): FlaggedCheck[] {
    const flagged: FlaggedCheck[] = [];
    for (const [i, check] of askedChecks.entries()) {
        const phrase = phrases[i];
        const isFlagged = phrase !== undefined && phrase !== '';
        if (!isFlagged)
            continue;
        flagged.push({ did: check.did, do: check.do, proof: phrase });
    }
    return flagged;
}

export async function collectFlaggedChecks($: EngineInterface, answer: string): Promise<FlaggedCheck[]> {
    const openTasks = await loadOpenTasks($);
    const earlierAnswers = await loadEarlierAnswers($);
    const askedChecks = listAskedChecks(answer, openTasks);
    const pending: Promise<string>[] = [];
    for (const check of askedChecks)
        pending.push(getReplyPhrase($, answer, check, openTasks, earlierAnswers));
    const phrases = await Promise.all(pending);
    return listFlaggedChecks(askedChecks, phrases);
}
