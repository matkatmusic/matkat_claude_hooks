import { spawnSync } from "node:child_process";

export function getOldPromptCommit(): string {
    return "27dcbb2d18527df9043254a9d85959f7079dbbca";
}
export function getNewPromptCommit(): string {
    return "bd6e59c3164ab8a645dc1a7594268a4dfe49ec86";
}
function getNewPromptIntroLines(): string[] {
    return [
        "You check one agent reply before the agent stops.",
        "",
        "Hook input JSON: $ARGUMENTS",
        "",
        "Read `last_assistant_message`." ,
        "It is the agent's final reply of this turn. Run each check below, accounting for the rules.",
        /// "Count an item as added to the task list, or as asked with `AskUserQuestion`, only when the reply text says so.",
    ];
}
function getNewPromptRulesLines(): string[] {
    return [
        "",
        "Rules for all checks:",
        "Do not flag the following cases; these cases always pass:",
        "- The reply only says the agent waits for the user, such as \"Waiting for your answer.\" or \"Tell me when to continue.\"",
        "- The reply says the agent is waiting for a subagent (helper) to finish, such as \"The task stays open until the helper finishes.\" or \"I'm waiting for the agent to send me their report.\".",
        "- The reply lists items that it added to the task list in this same turn (`TaskCreate`), or that it asks about with `AskUserQuestion`.",
        "- stop_hook_active is `true`, and the reply text says it asked with `AskUserQuestion` or added tasks with `TaskCreate`. A hook already blocked this stop once, so answer `{\"ok\": true, \"type\": \"task list | AskUserQuestion\"}`.",
        "- The whole reply is one bare JSON object with the following keys: `work`, `done`, `not_done`, `files`, `runningPrograms`, `nextSteps`, `traps`. A bare JSON object with these keys is an `idle-state` mod handoff, not a dropped issue, so answer `{\"ok\": true, \"type\": \"idle-state json\"}`.",
        "",
        "If every check's result is 'no', answer `{\"ok\": true, \"type\": \"waiting for subagent | idle-state json | waiting for user | task list | AskUserQuestion\"}`.",
        "Otherwise, answer `{\"ok\": false, \"reason\": \"<the reason of each 'yes' check, one after the other>\"}`.",
    ];
}
function getNewPromptChecksLines(): string[] {
    return [
        "",
        "Check #1: Does the agent's reply leave any expressions that could be interpreted as expecting the user to make a decision on, but don't use `AskUserQuestion` to explicitly ask the user? In other words, are there any cues for the user to catch or interpret without using `AskUserQuestion`?",
        // Old Check #1 detail lines are in git history.
        "",
        "Check #2: Does the reply say the agent is starting multi-step work now?",
        // Old Check #2 detail lines are in git history.
        "",
        "Check #3: Does the reply name work that still needs to be built and was not done this turn?",
        // Old Check #3 detail lines are in git history.
    ];
}
function getNewPromptReasonsLines(): string[] {
    return [
        "Reasons: ",
        "Check #1: \"<quote the sentence or sentences>. Use AskUserQuestion to resolve them now.\"",
        "Check #2: \"You are starting work on a task. Make or add to the project's task list (TaskCreate) before you continue. Delegate the build to one or more subagents, depending on the task or number of features being built. If spawning multiple subagents, ensure proper isolation of the code being edited; two subagents must not edit the same files at the same time: give each feature its own worktree (Agent isolation: 'worktree') and merge afterward, or run the subagents one after another.\"",
        "Check #3: \"<quote each item>. If an item is not on your task list, add it with TaskCreate, then end the turn.\""

    ];
}
function getNewPromptOverrideLines(): string[] {
    return [
        ...getNewPromptIntroLines(),
        ...getNewPromptRulesLines(),
        ...getNewPromptChecksLines(),
        ...getNewPromptReasonsLines(),
    ];
}
export function getNewPromptOverride(): string {
    return getNewPromptOverrideLines().join("\n");
}

function getPromptPathInRepo(): string {
    return "ask-dont-dump/mod/ask-dont-dump-prompt.md";
}

function readGitOutput(args: string[]): string {
    const proc = spawnSync("git", args, { cwd: import.meta.dirname, encoding: "utf8" });
    if (proc.status !== 0)
        throw new Error(`git ${args.join(" ")} exit ${proc.status}: ${proc.stderr}`);
    return proc.stdout;
}

function getRepoRoot(): string {
    return readGitOutput(["rev-parse", "--show-toplevel"]).trim();
}

export function loadPrompt(commit: string): string {
    const proc = spawnSync("git", ["show", `${commit}:${getPromptPathInRepo()}`], { cwd: getRepoRoot(), encoding: "utf8" });
    if (proc.status !== 0)
        throw new Error(`git show ${commit} exit ${proc.status}: ${proc.stderr}`);
    return proc.stdout;
}
