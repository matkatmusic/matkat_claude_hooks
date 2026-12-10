import { getReplyChecks } from '../mod/hooks/replyChecks';

export function getOldQuestionOrChoiceText(): string {
    return 'Your last message has at least one question or choice for the user. Use AskUserQuestion to have the user make a decision for each question or choice item in the message.';
}

export function getOldUnfinishedWorkText(): string {
    return 'Your last message mentioned incomplete or unstarted work. Use TaskCreate to track the work.';
}

export function getOldBugReportText(): string {
    return "Your last message reported a bug. Create a task in the session task list with TaskCreate to track the bug's resolution. Write a regression test that reproduces the buggy behavior and proves the fix works.";
}

export function getOldGitCommitText(): string {
    return 'Your last message made a claim about the repository state.  Confirm your claim before telling the user about the repository state';
}

export function getOldIncompleteTaskText(): string {
    return 'Your last message named an incomplete task.  Confirm against the codebase if the task is actually incomplete.  If the task is completed, mark the task as Completed.  Otherwise, use AskUserQuestion to ask the user if they want to tackle that incomplete task now.';
}

export function getOldMissingFunctionalityText(): string {
    return 'Your last message describes functionality that is missing. Use AskUserQuestion to ask the user if they want it built now, logged as a task, or ignored.';
}

function getOldHeadMissingFunctionalityText(): string {
    return 'Your last message describes functionality that is missing. Use AskUserQuestion to ask the user if they want the missing functionality built now, logged as a task, or ignored.';
}

function getFirstQuestionOrChoiceText(): string {
    return 'Your last message has a question or choice for the user. Use AskUserQuestion to have the user make a decision for each question or choice item in the message.';
}

function getFirstUnfinishedWorkText(): string {
    return 'Your last message has incomplete or unstarted work. Use TaskCreate to track the work.';
}

function getFirstBugReportText(): string {
    return "Your last message reported a bug. Create a task in the session task list with TaskCreate to track the bug's resolution. Write a regression test for the behavior the user reports.";
}

function getFirstGitCommitText(): string {
    return 'Your last message made a claim about the repo state.  Confirm your claim before telling the user';
}

function getFirstIncompleteTaskText(): string {
    return 'Your last message named an incomplete task.  Confirm against the codebase if the task is actually incomplete.  If the task is completed, mark the task as Completed.';
}

function getOldNudgeDidsForOldTexts(): Record<string, string> {
    return {
        [getOldBugReportText()]: 'Reported a bug',
        [getOldQuestionOrChoiceText()]: 'Asked the user a question or gave a choice',
        [getOldUnfinishedWorkText()]: 'Declared unfinished work',
        [getOldGitCommitText()]: 'Made a repo-state claim',
        [getOldIncompleteTaskText()]: 'Declared an open task',
        [getOldMissingFunctionalityText()]: 'Described missing functionality',
        [getOldHeadMissingFunctionalityText()]: 'Described missing functionality',
    };
}

function getOldNudgeDidsForFirstTexts(): Record<string, string> {
    return {
        [getFirstBugReportText()]: 'Reported a bug',
        [getFirstQuestionOrChoiceText()]: 'Asked the user a question or gave a choice',
        [getFirstUnfinishedWorkText()]: 'Declared unfinished work',
        [getFirstGitCommitText()]: 'Made a repo-state claim',
        [getFirstIncompleteTaskText()]: 'Declared an open task',
    };
}

function getOldNudgeDids(): Record<string, string> {
    return { ...getOldNudgeDidsForOldTexts(), ...getOldNudgeDidsForFirstTexts() };
}

export function assertOldNudgeDidsHaveChecks() {
    for (const [text, did] of Object.entries(getOldNudgeDids())) {
        let hasCheck = false;
        for (const check of getReplyChecks()) {
            if (check.did === did)
                hasCheck = true;
        }
        if (!hasCheck)
            throw new Error(`old nudge text has no REPLY_CHECKS row with did "${did}": ${text}`);
    }
}

export function containsOldNudge(nudgeText: string, did: string): boolean {
    for (const [text, textDid] of Object.entries(getOldNudgeDids())) {
        const isSameDid = textDid === did;
        const isTextPresent = nudgeText.includes(text);
        const isMatch = isSameDid && isTextPresent;
        if (isMatch)
            return true;
    }
    return false;
}
