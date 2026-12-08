export function getBugReportText(): string {
    return "The user is reporting a bug. Create a task in the session task list with TaskCreate to track the bug's resolution. Write a regression test for the behavior the user reports.";
}

export function getFeatureRequestText(): string {
    return 'The user is stating a feature request. Create a task in the session task list with TaskCreate to track it. If the request is ambiguous, use AskUserQuestion first to clarify what the user wants and align on the exact want.';
}

export function getChangeRequestText(): string {
    return 'The user is describing a change in functionality. Create a task in the session task list with TaskCreate to track the change. If the description is ambiguous or vague, use AskUserQuestion first to clarify what the user wants and align on the exact want.';
}

export function getAskIfUnclearSentence(): string {
    return "if anything I'm asking for is unclear, use AskUserQuestion to gain clarity and alignment before starting to build my request.";
}

export function getDefinedTexts(texts: (string | undefined)[]): string[] {
    const defined: string[] = [];
    for (const text of texts) {
        if (text !== undefined)
            defined.push(text);
    }
    return defined;
}
