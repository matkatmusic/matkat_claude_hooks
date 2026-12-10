#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { checkTaskListId } from "../shared/taskListId.ts";
// Stop hook: when the reply announces work is starting, tell the agent to use the task list.

export function getNudgeText(): string {
    return 'You are starting work on a task. Make or add to the project\'s task list (TaskCreate) before you continue. Delegate the build to subagents. If the work has two or more features that touch the same files, give each feature its own subagent in its own worktree (Agent isolation: "worktree") and merge afterward.';
}

export function getNoIdNote(): string {
    return " Tell the user that CLAUDE_CODE_TASK_LIST_ID is not set or is not a good value. Setting it lets the task list persist across sessions in this project.";
}

// Lowercase substrings; the message is lowercased before matching.
export function getStartingWorkPhrases(): string[] {
    return [
        "things to do",
        "tasks to do",
        "steps to do",
        "items to do",
        "starting on",
        "starting with",
        "fanning out",
    ];
}

function getQuoteCloser(char: string): string {
    const quoteClosers: Record<string, string> = { '"': '"', "“": "”", "`": "`" };
    return quoteClosers[char] ?? "";
}

interface QuoteScanState {
    kept: string;
    closer: string;
}

function scanCharInsideQuote(state: QuoteScanState, char: string): void {
    const isCloser = char === state.closer;
    if (isCloser)
        state.closer = "";
    state.kept += " ";
}

function scanChar(state: QuoteScanState, char: string): void {
    const isInQuote = state.closer !== "";
    if (isInQuote) {
        scanCharInsideQuote(state, char);
        return;
    }
    const opened = getQuoteCloser(char);
    const isOpener = opened !== "";
    if (isOpener) {
        state.closer = opened;
        state.kept += " ";
        return;
    }
    state.kept += char;
}

function removeQuotedText(message: string): string {
    const state: QuoteScanState = { kept: "", closer: "" };
    for (const char of message)
        scanChar(state, char);
    return state.kept;
}

export function isStartingWork(message: string): boolean {
    const unquoted = removeQuotedText(message).toLowerCase();
    const words = unquoted.replace(/[^a-z0-9]+/g, " ");
    const paddedWords = ` ${words} `;
    for (const phrase of getStartingWorkPhrases()) {
        const isPhraseFound = paddedWords.includes(` ${phrase} `);
        if (isPhraseFound)
            return true;
    }
    return false;
}

export function getReason(setupHelp: string): string {
    return setupHelp ? `${getNudgeText()}${getNoIdNote()} Show the user this setup help:\n${setupHelp}` : getNudgeText();
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    if (input.stop_hook_active)
        process.exit(0);
    const isStarting = isStartingWork(input.last_assistant_message ?? "");
    if (!isStarting)
        process.exit(0);
    const setupHelp = checkTaskListId(process.env.CLAUDE_CODE_TASK_LIST_ID) ?? "";
    console.log(JSON.stringify({ decision: "block", reason: getReason(setupHelp) }));
}

if (import.meta.main) {
    main();
}
