// test-helpers
export function getKeywords(): string[] {
    return ['question or choice', 'work is not finished/started', 'a bug report', 'statement of fact about the git repository', 'a named task (e.g. #12)', 'functionality that is missing from the codebase', 'a list of open items'];
}

export function findKeywordIndex(prompt: string): number {
    for (const [i, keyword] of getKeywords().entries()) {
        const hasKeyword = prompt.includes(keyword);
        if (hasKeyword)
            return i;
    }
    return -1;
}

function getMessageMarker(): string {
    return 'The message:\n';
}

function getSentenceNotInReply(): string {
    return 'A sentence the reply never wrote.';
}

export function formatStubAnswer(answerKind: string, prompt: string): string {
    if (answerKind === 'yes')
        return `yes: "${prompt.split(getMessageMarker()).pop()}"`;
    if (answerKind === 'yes-sentence-not-in-reply')
        return `yes: "${getSentenceNotInReply()}"`;
    return answerKind;
}
