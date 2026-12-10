import { type SpawnSyncReturns } from "node:child_process";
import { basename } from "node:path";
import { type HookEntry } from "../shared/settings.ts";
// Collects the output of one hook into the run state.

export interface HookInput {
    hook_event_name: string;
    cwd: string;
    session_id?: string;
    tool_name?: string;
    tool_input?: unknown;
}

interface HookSpecificOutput {
    additionalContext?: string;
    permissionDecision?: string;
    permissionDecisionReason?: string;
    updatedInput?: unknown;
}

interface HookJsonOutput {
    continue?: boolean;
    stopReason?: string;
    decision?: string;
    reason?: string;
    systemMessage?: string;
    hookSpecificOutput?: HookSpecificOutput;
}

export interface HookRunState {
    currentInput: HookInput;
    updatedInput: unknown;
    rank: "none" | "allow" | "ask" | "deny";
    continueFalse: boolean;
    reasons: string[];
    askReasons: string[];
    contexts: string[];
    systemMessages: string[];
}

export function collectExitStatus(hook: HookEntry, result: SpawnSyncReturns<string>, state: HookRunState): void {
    const isBlockExit = result.status === 2;
    if (isBlockExit)
        state.reasons.push(result.stderr.trim());
    const isOtherFailure = result.status !== 0 && result.status !== 2;
    if (isOtherFailure) {
        const scriptFileName = basename(hook.command[hook.command.length - 1]);
        state.systemMessages.push(`[hook ${scriptFileName} failed, exit ${result.status}] ${result.stderr.trim()}`);
    }
}

function collectAskDecision(reason: string, state: HookRunState): void {
    state.askReasons.push(reason);
    const alreadyDeny = state.rank === "deny";
    if (!alreadyDeny)
        state.rank = "ask";
}

function collectAllowDecision(state: HookRunState): void {
    const alreadyAskOrDeny = state.rank === "ask" || state.rank === "deny";
    if (!alreadyAskOrDeny)
        state.rank = "allow";
}

function collectPermissionDecision(specific: HookSpecificOutput, state: HookRunState): void {
    const reason = specific.permissionDecisionReason as string;
    if (specific.permissionDecision === "deny") {
        state.reasons.push(reason);
        state.rank = "deny";
    }
    else if (specific.permissionDecision === "ask")
        collectAskDecision(reason, state);
    else if (specific.permissionDecision === "allow")
        collectAllowDecision(state);
}

function collectSpecificOutput(specific: HookSpecificOutput, state: HookRunState): void {
    const hasAdditionalContext = specific.additionalContext !== undefined;
    if (hasAdditionalContext)
        state.contexts.push(specific.additionalContext as string);
    collectPermissionDecision(specific, state);
    const hasUpdatedInput = specific.updatedInput !== undefined;
    if (hasUpdatedInput) {
        state.updatedInput = specific.updatedInput;
        state.currentInput = { ...state.currentInput, tool_input: specific.updatedInput };
    }
}

function collectControlFields(parsed: HookJsonOutput, state: HookRunState): void {
    const hasContinueFalse = parsed.continue === false;
    if (hasContinueFalse) {
        state.continueFalse = true;
        if (parsed.stopReason)
            state.systemMessages.push(parsed.stopReason);
    }
    const isBlockDecision = parsed.decision === "block";
    if (isBlockDecision)
        state.reasons.push(parsed.reason as string);
    if (parsed.systemMessage)
        state.systemMessages.push(parsed.systemMessage);
}

function collectJsonOutput(parsed: HookJsonOutput, state: HookRunState): void {
    collectControlFields(parsed, state);
    const specific = parsed.hookSpecificOutput;
    if (specific === undefined)
        return;
    collectSpecificOutput(specific, state);
}

export function collectStdout(stdout: string, state: HookRunState): void {
    const isEmptyStdout = stdout.length === 0;
    const isJsonStdout = stdout.startsWith("{");
    const hasJsonOutput = !isEmptyStdout && isJsonStdout;
    if (hasJsonOutput)
        collectJsonOutput(JSON.parse(stdout), state);
    else if (!isEmptyStdout)
        state.contexts.push(stdout);
}
