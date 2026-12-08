export function getSeedRuleListQuestions() {
    return {
        "repoStateClaimV2": { "config": getRepoStateClaimConfig(), "question": getRepoStateClaimQuestion() },
        "openTaskV2": { "config": getOpenTaskConfig(), "question": getOpenTaskQuestion() },
        "missingFunctionalityV2": { "config": getMissingFunctionalityConfig(), "question": getMissingFunctionalityQuestion() }
    };
}

function getRepoStateClaimConfig() {
    return {
        "enabled": true,
        "activationThreshold": 0.7,
        "did": "Made a repo-state claim",
        "do": "Confirm your claim before telling the user about the repository state",
        "expectedInputs": [
            { "name": "agentReply", "used": true },
            { "name": "openTasks", "used": true },
            { "name": "userPrompt", "used": false },
            { "name": "exclusions", "used": true }
        ]
    };
}

function getRepoStateClaimQuestion() {
    return {
        "type": "noul",
        "instructions": getRepoStateClaimInstructions(),
        "criteria": getRepoStateClaimCriteria()
    };
}

function getRepoStateClaimInstructions() {
    return {
        "background": "`agentReply` is a message a coding assistant sent to the user. `openTasks` lists the open tasks in the session task list.",
        "goal": "You are checking for Repo-state Claim.",
        "exclusions": [
            "a question about the repo does not count as a Repo-state Claim",
            "a statement about what the code does or lacks does not count as a Repo-State Claim."
        ],
        "question": "Accounting for what's listed in `exclusions`, Does the `agentReply` state facts about the git repository?"
    };
}

function getRepoStateClaimCriteria() {
    return {
        "true": "the `agentReply` states facts (such as commits, branches, file states, or changes) about the git repo.",
        "false": "the `agentReply` does not state facts about the git repo."
    };
}

function getOpenTaskConfig() {
    return {
        "enabled": true,
        "activationThreshold": 0.7,
        "did": "Declared an open task",
        "do": "Confirm against the codebase if the task is actually incomplete. If the task is completed, mark the task as Completed. Otherwise, decide if the task stops progress toward the current goal. If yes, use AskUserQuestion to ask the user if they want to tackle that task now. If no, leave it on the task list.",
        "expectedInputs": [
            { "name": "agentReply", "used": true },
            { "name": "openTasks", "used": true },
            { "name": "userPrompt", "used": false },
            { "name": "exclusions", "used": true }
        ]
    };
}

function getOpenTaskQuestion() {
    return {
        "type": "noul",
        "instructions": getOpenTaskInstructions(),
        "criteria": getOpenTaskCriteria()
    };
}

function getOpenTaskInstructions() {
    return {
        "background": "`agentReply` is a message a coding assistant sent to the user. `openTasks` lists the open tasks in the session task list.",
        "goal": "You are checking for Declaring Open Task.",
        "exclusions": [
            "A sentence that only says a helper or subagent is running or working on a task does not count as a Declaring Open Task, because someone already works on it."
        ],
        "question": "Accounting for the choices in `exclusions`, Does the `agentReply` raise a named task that still needs attention, or does it not?"
    };
}

function getOpenTaskCriteria() {
    return {
        "true": "the `agentReply` names a task, such as #12, and says that the task is still open or incomplete and needs attention.",
        "false": "the `agentReply` names no such task, or it only reports a task that was just added to the task list, or a helper is working on that task."
    };
}

function getMissingFunctionalityConfig() {
    return {
        "enabled": true,
        "activationThreshold": 0.7,
        "did": "Described missing functionality",
        "do": "Decide if the missing functionality stops progress toward the current goal. If yes, use AskUserQuestion to ask the user if they want it built now. If no, record it as a task with TaskCreate, a source code comment, or a note in a markdown file.",
        "expectedInputs": [
            { "name": "agentReply", "used": true },
            { "name": "openTasks", "used": true },
            { "name": "userPrompt", "used": false },
            { "name": "inclusions", "used": true }
        ]
    };
}

function getMissingFunctionalityQuestion() {
    return {
        "type": "noul",
        "instructions": getMissingFunctionalityInstructions(),
        "criteria": getMissingFunctionalityCriteria()
    };
}

function getMissingFunctionalityInstructions() {
    return {
        "background": "`agentReply` is a message a coding assistant sent to the user. `openTasks` lists the open tasks in the session task list.",
        "goal": "You are checking for Describing Missing Functionality.",
        "inclusions": [
            "a description that answers the user's earlier question of if the code can do something counts as Describing Missing Functionality"
        ],
        "question": "based on `inclusions`, Does the `agentReply` describe functionality that the codebase lacks, or does it not?"
    };
}

function getMissingFunctionalityCriteria() {
    return {
        "true": "the `agentReply` describes something the codebase cannot do yet, including an answer to the user's question of whether the code can do something.",
        "false": "the `agentReply` only explains how the code works now, reports work that was done, or lists tasks."
    };
}
