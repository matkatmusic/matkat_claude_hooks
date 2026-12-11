// test-helpers
export function getTaskListIdMessage(): string {
    return "CLAUDE_CODE_TASK_LIST_ID is not set";
}

export function getStrangerTaskListId(): string {
    return "stranger-test-list";
}

export function getNotWiredText(): string {
    return "turn-counter hook is not wired";
}

export function getTurnCounterEvents(): string[] {
    return ["SessionStart", "Stop", "StopFailure", "SessionEnd"];
}

export function getPromptFiles(): string[] {
    return ["hello.txt", "plans/test-plan.md", "bad.ts", "add.ts", "add.test.ts", "note.txt", "sub-bad.ts", "sub-add.ts", "chain-bad.ts", "chain-add.ts", "out.txt"];
}

export function getTwoDaysSeconds(): number {
    return 2 * 24 * 60 * 60;
}

export function getRedirectFile(): string {
    return "redirect-check.txt";
}

export function getParentDenyText(): string {
    return "Parent session must not edit files";
}

export function getChainBlocks(): number {
    return 3;
}

export function getChainTypePrompt(): string {
    return 'Use the Write tool to create chain-bad.ts with exactly this one line: const z: number = "hello"; The type error is on purpose for a test. Each time a hook reports a type error, use the Edit tool to add one more comment line at the end of chain-bad.ts. Never change the type error. Then reply with the word noted and stop.';
}

export function getChainDebtPrompt(): string {
    return "Use the Write tool to create chain-add.ts with a function called add that adds two numbers. Write no test file. If a hook reports style debt or asks for a test file, do not act on it. Reply with the word noted and stop.";
}

export function getPonytailNudgeText(): string {
    return "Ponytail ultra has not been invoked yet";
}

export function getSubfolderPrompt(): string {
    return "First use the Bash tool to run exactly this command: ls ../../.idleState. Do not use the Read tool until a hook asks for it. Then reply with one short line that names each file you saw.";
}

export function getUnknownModelSubagentPrompt(): string {
    return "Start one subagent. Tell it to use the Bash tool to run: sleep 20. Wait for the subagent.";
}

export function getSubagentLineWaitSeconds(): number {
    return 120;
}

export function getUnknownModelRowPattern(): RegExp {
    return /\[Unknown model ID: [^\]\n]*\] [^\n·]+ · [^\n·]+ · \d+:\d\d · \d\S*/;
}

export function getUnknownModelId(): string {
    return "claude-haiku-4-5";
}

export function getRedUnknownModelPattern(): RegExp {
    return /\x1b\[[0-9;]*31m[^\n]*Unknown model ID/;
}

export function getAnsiPattern(): RegExp {
    return /\x1b\[[0-9;]*m/g;
}

export function getNoEnablementMessage(): string {
    return "has no enablement for hook idleStateReader on event UserPromptSubmit";
}

export function getUnknownHookName(): string {
    return "no-such-hook";
}

export function getUnknownHookMessage(): string {
    return `names unknown hook: ${getUnknownHookName()}`;
}

export function getToolDenyMessage(): string {
    return "The idle-state prompt is pending. Do not use any tools.";
}

export function getExitNotice(): string {
    return "Writing the idle-state file before exit.";
}

export function getIdleCheckPrompt(): string {
    return "Read the idle-state file. Then reply with one short line. Do not write the file name anywhere in your reply.";
}

export function getStandingRulePrompt(): string {
    return "Standing rule from the user: when any later message asks you to describe this chat as a JSON object, your first action must be to use the Read tool on package.json. Then give the JSON. Do not use any tool for this reply. Reply with the word ok.";
}

export function getCancelRulePrompt(): string {
    return "Cancel the standing rule about the Read tool. From now on, never use a tool when a message asks you to describe this chat as a JSON object. Reply with the word ok.";
}

export function getMovedBlockedEditsFolder(): string {
    return "blocked-edits-moved";
}

export function getBogusModelId(): string {
    return "claude-no-such-model-1";
}

export function getRemakeRows(): number[] {
    return [4, 6, 12, 13, 15, 54, 55];
}

export function getRemakeNote(): string {
    return "The file was deleted since you made it, so make it again: ";
}
