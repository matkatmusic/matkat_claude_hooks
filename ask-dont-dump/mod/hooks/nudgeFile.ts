import type { EngineInterface } from 'claude-code';

export interface FlaggedCheck { did: string; do: string; proof: string }

function getNudgeFolder(): string {
    return '.claude_hooks/ask-dont-dump';
}

function getYesPattern(): RegExp {
    return /^yes/i;
}

function getLeadingFillerPattern(): RegExp {
    return /^[.:,\s]+/;
}

function getSurroundingQuotesPattern(): RegExp {
    return /^["'`“”‘’]+|["'`“”‘’]+$/g;
}

function getFirstQuotedTextPattern(): RegExp {
    return /["“”]([^"“”]+)["“”]/;
}

export function buildNudgePath(root: string, sessionId: string): string {
    return `${root}/${getNudgeFolder()}/${sessionId}.json`;
}

function findQuotedPhraseInAnswer(afterYes: string, answer: string): string | undefined {
    const quotedMatch = afterYes.match(getFirstQuotedTextPattern());
    if (quotedMatch === null)
        return undefined;
    const quotedText = (quotedMatch[1] ?? '').trim();
    const isQuotedTextInAnswer = answer.includes(quotedText);
    if (isQuotedTextInAnswer)
        return quotedText;
    return undefined;
}

function parseUnquotedPhrase(afterYes: string, answer: string): string {
    const withoutFiller = afterYes.replace(getLeadingFillerPattern(), '');
    const unquoted = withoutFiller.replace(getSurroundingQuotesPattern(), '').trim();
    const isInAnswer = answer.includes(unquoted);
    if (isInAnswer == false)
        return '';
    return unquoted;
}

export function parseYesPhrase(replyText: string, answer: string): string {
    const trimmedText = replyText.trim();
    const isYes = getYesPattern().test(trimmedText);
    if (isYes == false)
        return '';
    const afterYes = trimmedText.slice('yes'.length);
    const quotedPhrase = findQuotedPhraseInAnswer(afterYes, answer);
    if (quotedPhrase !== undefined)
        return quotedPhrase;
    return parseUnquotedPhrase(afterYes, answer);
}

export async function writeNudgeFile($: EngineInterface, flagged: FlaggedCheck[]): Promise<string> {
    const root = await $.session.root();
    const sessionId = await $.session.id();
    const path = buildNudgePath(root, sessionId);
    await $.fs.write(path, JSON.stringify(flagged, null, 2));
    return path;
}

export async function removeNudgeFile($: EngineInterface, sessionId: string): Promise<void> {
    const root = await $.session.root();
    const path = buildNudgePath(root, sessionId);
    const hasFile = await $.fs.exists(path);
    if (!hasFile)
        return;
    const result = await $.process.run(['rm', path]);
    const isRemoveFailed = result.exitCode !== 0;
    if (isRemoveFailed)
        throw new Error(`ask-dont-dump: rm ${path} exited with ${result.exitCode}: ${result.stderr}`);
}
