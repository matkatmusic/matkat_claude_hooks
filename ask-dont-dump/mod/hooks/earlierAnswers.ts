import type { EngineInterface, SessionMessage } from 'claude-code';

export interface EarlierAnswer { question: string; answer: string }

type ToolUse = SessionMessage['toolUses'][number];

function collectToolUseAnswers(toolUse: ToolUse, earlierAnswers: EarlierAnswer[]): void {
    const isAskUserQuestion = toolUse.tool === 'AskUserQuestion';
    if (!isAskUserQuestion)
        return;
    const record = toolUse.result as { answers?: Record<string, string> } | undefined;
    const answers = record?.answers;
    if (answers === undefined)
        return;
    for (const [question, answer] of Object.entries(answers))
        earlierAnswers.push({ question, answer });
}

export async function loadEarlierAnswers($: EngineInterface): Promise<EarlierAnswer[]> {
    const earlierAnswers: EarlierAnswer[] = [];
    const messages = await $.session.messages();
    for (const message of messages) {
        for (const toolUse of message.toolUses)
            collectToolUseAnswers(toolUse, earlierAnswers);
    }
    return earlierAnswers;
}

export function formatEarlierAnswers(earlierAnswers: EarlierAnswer[]): string {
    const lines: string[] = [];
    for (const earlierAnswer of earlierAnswers)
        lines.push(`${earlierAnswer.question} -> ${earlierAnswer.answer}`);
    return lines.join('\n');
}
