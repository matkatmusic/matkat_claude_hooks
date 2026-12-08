// Builds the merged hook output JSON for one event.
interface HookSpecificOutput {
    hookEventName: string;
    permissionDecision?: string;
    permissionDecisionReason?: string;
    updatedInput?: unknown;
    additionalContext?: string;
}

interface HookOutput {
    hookSpecificOutput?: HookSpecificOutput;
    decision?: string;
    reason?: string;
    systemMessage?: string;
    continue?: boolean;
    stopReason?: string;
}

function fillPermissionDecision(specific: HookSpecificOutput, reasons: string[], askReasons: string[], shouldAllow: boolean): void {
    if (reasons.length > 0) {
        specific.permissionDecision = "deny";
        specific.permissionDecisionReason = reasons.join("\n\n");
    }
    else if (askReasons.length > 0) {
        specific.permissionDecision = "ask";
        specific.permissionDecisionReason = askReasons.join("\n\n");
    }
    else if (shouldAllow) {
        specific.permissionDecision = "allow";
    }
}

function isReportable(specific: HookSpecificOutput): boolean {
    const hasPermissionDecision = specific.permissionDecision !== undefined;
    const hasContext = specific.additionalContext !== undefined;
    return hasPermissionDecision || hasContext;
}

function fillPreToolUseOutput(output: HookOutput, event: string, reasons: string[], askReasons: string[], contexts: string[], rank: string, updatedInput: unknown): void {
    const specific: HookSpecificOutput = { hookEventName: event };
    const hasUpdatedInput = updatedInput !== undefined;
    const isAllowRank = rank === "allow";
    const shouldAllow = isAllowRank || hasUpdatedInput;
    fillPermissionDecision(specific, reasons, askReasons, shouldAllow);
    if (hasUpdatedInput)
        specific.updatedInput = updatedInput;
    if (contexts.length > 0)
        specific.additionalContext = contexts.join("\n\n");
    const specificIsReportable = isReportable(specific);
    if (specificIsReportable)
        output.hookSpecificOutput = specific;
}

function fillBlockableOutput(output: HookOutput, event: string, reasons: string[], contexts: string[]): void {
    const hasReasons = reasons.length > 0;
    if (hasReasons) {
        output.decision = "block";
        output.reason = reasons.join("\n\n");
    }
    if (contexts.length > 0)
        output.hookSpecificOutput = { hookEventName: event, additionalContext: contexts.join("\n\n") };
}

function fillOtherEventOutput(output: HookOutput, event: string, reasons: string[], contexts: string[], systemMessages: string[]): void {
    if (reasons.length > 0)
        systemMessages.push(reasons.join("\n\n"));
    if (contexts.length > 0)
        output.hookSpecificOutput = { hookEventName: event, additionalContext: contexts.join("\n\n") };
}

function fillSystemMessageFields(output: HookOutput, systemMessages: string[], continueFalse: boolean): void {
    if (systemMessages.length > 0)
        output.systemMessage = systemMessages.join("\n\n");
    if (continueFalse) {
        output.continue = false;
        output.stopReason = systemMessages.join("\n\n");
    }
}

export function buildHookOutput(event: string, reasons: string[], askReasons: string[], contexts: string[], systemMessages: string[], rank: "none" | "allow" | "ask" | "deny", updatedInput: unknown, continueFalse: boolean): string {
    const output: HookOutput = {};
    const isPreToolUse = event === "PreToolUse";
    const isBlockable = event === "Stop" || event === "SubagentStop" || event === "PostToolUse" || event === "UserPromptSubmit";
    if (isPreToolUse)
        fillPreToolUseOutput(output, event, reasons, askReasons, contexts, rank, updatedInput);
    else if (isBlockable)
        fillBlockableOutput(output, event, reasons, contexts);
    else
        fillOtherEventOutput(output, event, reasons, contexts, systemMessages);
    fillSystemMessageFields(output, systemMessages, continueFalse);
    const hasOutput = Object.keys(output).length > 0;
    return hasOutput ? JSON.stringify(output) : "";
}
