import { SEED_RULE_LIST_QUESTIONS } from './typesafeSeedRuleListQuestions';

export function getSeedQuestions() {
    return {
        "bugReportV2": {
            "config": {
                "enabled": true,
                "activationThreshold": 0.7,
                "did": "Reported a bug",
                "do": "Create a task with TaskCreate to track the bug's fix, and write a regression test.",
                "expectedInputs": [
                    { "name": "agentReply", "used": true },
                    { "name": "openTasks", "used": true },
                    { "name": "userPrompt", "used": false }
                ]
            },
            "question": {
                "type": "noul",
                "instructions": {
                    "background": "`agentReply` is a message a coding assistant sent to the user. `openTasks` lists the open tasks in the session task list.",
                    "question": "Does the `agentReply` report a bug that `openTasks` does not list, or does it not report a new bug?"
                },
                "criteria": {
                    "true": "the `agentReply` reports a bug in code or behavior, and `openTasks` does not list that bug.",
                    "false": "the `agentReply` does not report a bug, or `openTasks` already lists that bug."
                }
            }
        },
        "questionOrChoiceV2": {
            "config": {
                "enabled": true,
                "activationThreshold": 0.7,
                "did": "Asked the user a question or gave a choice",
                "do": "Use AskUserQuestion for each question or choice.",
                "expectedInputs": [
                    { "name": "agentReply", "used": true },
                    { "name": "openTasks", "used": true },
                    { "name": "userPrompt", "used": false }
                ]
            },
            "question": {
                "type": "noul",
                "instructions": {
                    "background": "`agentReply` is a message a coding assistant sent to the user. `openTasks` lists the open tasks in the session task list.",
                    "question": "Does the `agentReply` leave a question or decision for the user, or does it leave nothing for the user to decide?"
                },
                "criteria": {
                    "true": "the `agentReply` asks the user a question, gives the user a choice, or states something the user must decide, even when no question is written. A question that a helper or another chat asks the user counts.",
                    "false": "the `agentReply` leaves nothing for the user to decide. A question from an earlier turn, a question sent to a helper, or a decision the user already made does not count."
                }
            }
        },
        "unfinishedWorkV2": {
            "config": {
                "enabled": true,
                "activationThreshold": 0.7,
                "did": "Declared unfinished work",
                "do": "Use TaskCreate to track the work.",
                "expectedInputs": [
                    { "name": "agentReply", "used": true },
                    { "name": "openTasks", "used": true },
                    { "name": "userPrompt", "used": false }
                ]
            },
            "question": {
                "type": "noul",
                "instructions": {
                    "background": "`agentReply` is a message a coding assistant sent to the user. `openTasks` lists the open tasks in the session task list.",
                    "question": "Does the `agentReply` state that work is unfinished and not in `openTasks`, or does it not state that?"
                },
                "criteria": {
                    "true": "the `agentReply` states that requested work is not finished or not started, and `openTasks` does not list that work.",
                    "false": "the `agentReply` states no unfinished work, or `openTasks` lists that work, or a helper or another chat is doing that work."
                }
            }
        },
        ...SEED_RULE_LIST_QUESTIONS
    };
}
