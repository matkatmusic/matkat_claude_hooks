/**
 * Add more question/result pairs to the array that getReplyChecks returns as needed.
 * skipsListedTasks: the check is skipped when every task number in the reply is an open task, and Haiku sees the open tasks.
 */
export interface ReplyCheck { question: string; correction: string; did: string; do: string; skipsListedTasks?: boolean; name?: string; footnote?: string }
export function getReplyChecks(): ReplyCheck[] {
    return [
        getBugReportCheck(),
        getOpenItemsCheck(),
        getQuestionOrChoiceCheck(),
        // { question: 'incomplete or unstarted work', result: UNFINISHED_WORK_TEXT, skipsListedTasks: true },
        getUnfinishedWorkCheck(),
        getRepoStateClaimCheck(),
        // { question: 'an open or incomplete task', result: INCOMPLETE_TASK_TEXT },
        getOpenTaskCheck(),
        getMissingFunctionalityCheck(),
    ];
}
function getBugReportCheck(): ReplyCheck {
    return {
        question: 'a bug report',
        correction: "Your last message reported a bug. Create a task in the session task list with TaskCreate to track the bug's resolution. Write a regression test that reproduces the buggy behavior and proves the fix works.",
        did: 'Reported a bug',
        do: "Create a task with TaskCreate to track the bug's fix, and write a regression test.",
        skipsListedTasks: true,
    };
}
function getOpenItemsCheck(): ReplyCheck {
    return {
        question: 'a list of open items',
        correction: 'Your last message wrote a list of open items.',
        did: 'Reported open items',
        do: 'Use AskUserQuestion for each open item, so it can be closed.',
        skipsListedTasks: false,
    };
}
function getQuestionOrChoiceCheck(): ReplyCheck {
    return {
        question: 'a question or choice for the user',
        correction: 'Your last message has at least one question or choice for the user. Use AskUserQuestion to have the user make a decision for each question or choice item in the message.',
        did: 'Asked the user a question or gave a choice',
        do: 'Use AskUserQuestion for each question or choice.',
        footnote: 'a list under a heading such as "Decisions for you" or "Choices for you", in any letter case, counts as a choice for the user, even with no question mark. A status sentence about who decides, or when a helper or another chat does queued work (for example "You decide when it does the work."), does not count when it asks nothing.',
    };
}
function getUnfinishedWorkCheck(): ReplyCheck {
    return {
        name: 'Declaring Unfinished Work',
        question: 'a statement that requested/completed work is not finished/started',
        correction: 'Your last message mentioned incomplete or unstarted work.',
        did: 'Declared unfinished work',
        do: 'Use TaskCreate to track the work.',
        skipsListedTasks: true,
        footnote: 'a question asking permission to start work does not count as Declaring Unfinished Work. A description of missing functionality does not count as Declaring Unfinished Work. A sentence that only reports that a helper, subagent or another chat is working on something, or has made no change yet, does not count as Declaring Unfinished Work. A sentence that only says code or changes wait for a commit does not count as Declaring Unfinished Work.',
    };
}
function getRepoStateClaimCheck(): ReplyCheck {
    return {
        name: 'Repo-state Claim',
        question: 'a statement of fact about the git repository itself, such as which files, commits, branches, or changes exist',
        correction: "Your last message made a claim about the repository state.",
        did: 'Made a repo-state claim',
        do: 'Confirm your claim before telling the user about the repository state',
        footnote: 'a question about the repo does not count as a Repo-state Claim.  a statement about what the code does or lacks does not count as a Repo-State Claim.',
    };
}
function getOpenTaskCheck(): ReplyCheck {
    return {
        name: 'Declaring Open Task',
        question: 'a named task (e.g. #12) claimed to be still open or incomplete',
        correction: 'Your last message named an incomplete task.',
        did: 'Declared an open task',
        do: 'Confirm against the codebase if the task is actually incomplete. If the task is completed, mark the task as Completed. Otherwise, decide if the task stops progress toward the current goal. If yes, use AskUserQuestion to ask the user if they want to tackle that task now. If no, leave it on the task list.',
        footnote: 'a question about starting tasks or specific work does not count as a Declaring Open Task. A sentence that only says a helper or subagent is running or working on a task does not count as a Declaring Open Task, because someone already works on it.',
    };
}
function getMissingFunctionalityCheck(): ReplyCheck {
    return {
        name: 'Describing Missing Functionality',
        question: 'a description of functionality that is missing from the codebase',
        correction: 'Your last message describes functionality that is missing.',
        did: 'Described missing functionality',
        do: 'Decide if the missing functionality stops progress toward the current goal. If yes, use AskUserQuestion to ask the user if they want it built now. If no, record it as a task with TaskCreate, a source code comment, or a note in a markdown file.',
        footnote: "a description that answers the user's earlier question of if the code can do something counts as Describing Missing Functionality.",
    };
}
