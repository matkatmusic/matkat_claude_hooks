// test-helpers
import { readFileSync } from "node:fs";

export type DispatchValues = Record<string, string | string[]>;

export function readDispatchSettings(): { values: Record<string, DispatchValues> } {
    return JSON.parse(readFileSync(`${import.meta.dirname}/../../dispatcher/dispatch.json`, "utf8"));
}

export function getTmuxValues(): DispatchValues {
    return readDispatchSettings().values["claude-tmux"] ?? {};
}

export function getTmuxValueKeys(): string[] {
    return [
        "CLAUDE_HOOKS_CLAUDE_TMUX_MODEL", "CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_MODEL",
        "CLAUDE_HOOKS_CLAUDE_TMUX_DIALOG_WAIT_SECONDS",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HANDOFF_WAIT_SECONDS",
        "CLAUDE_HOOKS_CLAUDE_TMUX_CLOSE_WAIT_SECONDS",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HANDOFF_COMMAND",
        "CLAUDE_HOOKS_CLAUDE_TMUX_TAKEOVER_PROMPT",
        "CLAUDE_HOOKS_CLAUDE_TMUX_SWAP_FAILED_NOTICE",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_SUPERVISOR_PROMPT",
        "CLAUDE_HOOKS_CLAUDE_TMUX_MAIN_TEAM_RULE",
        "CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_TEAM_RULE",
        "CLAUDE_HOOKS_CLAUDE_TMUX_RUN_HELPER_RULE",
    ];
}

export function getTmuxWaitSecondsKeys(): string[] {
    const waitKeys: string[] = [];
    for (const valueKey of getTmuxValueKeys()) {
        const endsWithWaitSeconds = valueKey.endsWith("_WAIT_SECONDS");
        if (endsWithWaitSeconds) {
            waitKeys.push(valueKey);
        }
    }
    return waitKeys;
}

export function joinValue(valueKey: string): string {
    return [getTmuxValues()[valueKey]].flat().join("\n");
}

export function listFieldNames(text: string): string[] {
    const uniqueFieldNames = new Set<string>();
    for (const fieldMatch of text.matchAll(/\{(\w+)\}/g)) {
        uniqueFieldNames.add(fieldMatch[1]);
    }
    const fieldNames: string[] = [];
    for (const fieldName of uniqueFieldNames) {
        fieldNames.push(fieldName);
    }
    return fieldNames.sort();
}
