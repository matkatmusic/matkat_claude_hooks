#!/usr/bin/env bun
import { readFileSync, mkdirSync, writeFileSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { getSetting } from "../shared/settings.ts";
import { isBashCommandBlocked } from "./bashBlockPattern.ts";
import { BlockParentEditsConstants, isBlockedParentModel } from "./blockParentEditsModels.ts";
// PreToolUse: blocks file edits from the parent (claude-fable-* or claude-opus-5 and later) session. Subagents may edit.

interface ParentEditHookInput {
    session_id?: string;
    agent_id?: string;
    agent_type?: string;
    transcript_path: string;
    permission_mode?: string;
    tool_name: string;
    tool_input?: { command?: string; file_path?: string };
    settings?: Record<string, string>;
}

interface DenyRule {
    blocked: boolean;
    reason: string;
}

function removeOldSavedEdits(dir: string): void {
    const names = readdirSync(dir);
    for (let i = 0; i < names.length; i++) {
        const filePath = join(dir, names[i]);
        const isOld = Date.now() - statSync(filePath).mtimeMs > BlockParentEditsConstants.getInstance().savedEditMaxAgeMs;
        if (isOld)
            unlinkSync(filePath);
    }
}

function isBlockedParentSession(input: ParentEditHookInput): boolean {
    const isSubagent = typeof input.agent_id === "string" || typeof input.agent_type === "string";
    const isBlockedModelParent = !isSubagent && isBlockedParentModel(input.transcript_path);
    const parentInPlanMode = input.permission_mode === "plan";
    return isBlockedModelParent && !parentInPlanMode;
}

function buildDenyRules(input: ParentEditHookInput): DenyRule[] {
    const isSubagent = typeof input.agent_id === "string" || typeof input.agent_type === "string";
    const subagentModel = process.env.CLAUDE_CODE_SUBAGENT_MODEL ?? "";
    const isFableSubagent = isSubagent && subagentModel.startsWith("claude-fable");
    return [
        { blocked: isFableSubagent, reason: "Fable subagents must not edit files. Fable should never edit code.  Change the CLAUDE_CODE_SUBAGENT_MODEL in the global .claude/settings.json environment variable to something other than a Fable model." },
        { blocked: isBlockedParentSession(input), reason: "Parent session must not edit files. Delegate the edit to a subagent." },
    ];
}

function findDenyReason(denyRules: DenyRule[]): string {
    for (let i = 0; i < denyRules.length; i++) {
        if (denyRules[i].blocked)
            return denyRules[i].reason;
    }
    return "";
}

function isToolCallBlocked(input: ParentEditHookInput): boolean {
    const toolName = input.tool_name;
    let blocked = toolName === "Edit" || toolName === "Write" || toolName === "NotebookEdit";
    if (toolName === "Bash")
        blocked = isBashCommandBlocked(input.tool_input?.command ?? "");
    const isIdleStateFile = (toolName === "Write" || toolName === "Edit") && String(input.tool_input?.file_path ?? "").includes("/.idleState/");
    if (isIdleStateFile)
        blocked = false;
    return blocked;
}

function saveBlockedToolCall(input: ParentEditHookInput): string {
    const dir = getSetting(input, "CLAUDE_HOOKS_BLOCKED_EDITS_DIR");
    mkdirSync(dir, { recursive: true });
    removeOldSavedEdits(dir);
    const savedPath = join(dir, `${input.session_id}-${Date.now()}.json`);
    writeFileSync(savedPath, JSON.stringify(input.tool_input, null, 2));
    return savedPath;
}

function printDeny(denyReason: string): void {
    console.log(
        JSON.stringify({
            hookSpecificOutput: {
                hookEventName: "PreToolUse",
                permissionDecision: "deny",
                permissionDecisionReason: denyReason,
            },
        }),
    );
}

function buildFinalDenyReason(input: ParentEditHookInput, denyReason: string): string {
    const parentSessionBlocked = isBlockedParentSession(input);
    if (!parentSessionBlocked)
        return denyReason;
    const savedPath = saveBlockedToolCall(input);
    return `${denyReason} Your blocked tool call is saved at ${savedPath} (JSON of the tool input). Tell the subagent to read that file and apply it. Do not repeat its content in the prompt. Keep the prompt short: file paths, the change, how to check it. No background.`;
}

function main(): void {
    const input: ParentEditHookInput = JSON.parse(readFileSync(0, "utf8"));
    const denyReason = findDenyReason(buildDenyRules(input));
    if (!denyReason)
        process.exit(0);
    const toolCallBlocked = isToolCallBlocked(input);
    if (!toolCallBlocked)
        return;
    printDeny(buildFinalDenyReason(input, denyReason));
}

if (import.meta.main) {
    main();
}
